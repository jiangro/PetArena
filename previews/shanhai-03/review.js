// 审核页只读本地素材。所有选装操作仅在页面内存中生效。
const { beasts, stages, forms, labels, strong } = catalog;
const el = id => document.getElementById(id);
const art = (b, stage) => 'art/' + b.key + '-' + stage + '.webp';
const caption = s => forms[s].label.split(' /')[0];
const nameList = keys => keys.map(k => labels[k]).join('、');
let pet = beasts[0];
let loadout = [];

/** 总览与单宠共用同一组立绘，点击总览任一格即可进入对应分支。 */
el('atlas').innerHTML = '<div class="row"><span>原色</span>' + stages.map(s => '<span>' + caption(s) + '</span>').join('') + '</div>' +
  beasts.map(b => `<div class="row" style="--tint:${b.tint}"><b>${b.name}<br><span>${labels[b.kind]}系</span></b>${stages.map(s =>
    `<button data-key="${b.key}" data-stage="${s}"><img src="${art(b,s)}" alt="${b.name + caption(s)}"></button>`).join('')}</div>`).join('');
el('pets').innerHTML = beasts.map(b => `<button data-key="${b.key}" style="--tint:${b.tint}"><img src="${art(b,'lv50')}" alt="">${b.name}<span>${labels[b.kind]}系</span></button>`).join('');
el('grid').innerHTML = stages.map(s => `<button data-stage="${s}"><img alt="">${caption(s)}</button>`).join('');

/** 总览、浅底及镜像均为本地查看选项，不改变单张资源。 */
for (const id of ['mirror', 'light', 'all']) {
  el(id).onclick = () => {
    const on = document.body.classList.toggle(id);
    el(id).setAttribute('aria-pressed', on);
    if (id === 'all') {
      el('atlas').hidden = !on;
      el('single').hidden = on;
      el(id).textContent = on ? '返回单宠' : '全部 45 张';
    }
  };
}

/** 对照所选等级和分支刷新立绘，避免 15 级合流时丢失面板分支。 */
function show() {
  const level = Number(el('level').value);
  const branch = el('branch').value;
  const row = pet.rows[level-1];
  const stats = row[branch];
  document.body.style.setProperty('--tint', pet.tint);
  el('index').textContent = '山海异兽　/　0' + (beasts.indexOf(pet)+1);
  el('title').textContent = pet.name;
  el('element').textContent = labels[pet.kind] + '系 · ' + pet.weather;
  el('motto').textContent = pet.motto;
  el('portrait').src = el('original').href = art(pet,stats.form);
  el('portrait').alt = pet.name + caption(stats.form);
  el('stage').textContent = forms[stats.form].label + (level === 50 && ['baize','zhulong'].includes(pet.key) ? ' · 首领原图' : '');
  el('sheet').href = (['baize','hundun'].includes(pet.key) ? pet.key + '-v2' : pet.key) + '.png';
  el('trait').innerHTML = `<b>被动提案 · ${pet.trait}</b><span>${pet.passive}</span>`;
  for (const tab of el('pets').children) tab.setAttribute('aria-pressed', tab.dataset.key === pet.key);
  for (const tile of el('grid').children) {
    tile.setAttribute('aria-pressed', tile.dataset.stage === stats.form);
    tile.firstElementChild.src = art(pet,tile.dataset.stage);
  }
  // 仅切换异兽时更新正式版的动作与状态资源。
  if(el('poses').dataset.key!==pet.key){
    el('poses').dataset.key=pet.key;
    const labels='呼吸 行走 伸懒腰 打哈欠 睡眠 进食 跳跃 受击 警觉 在线 挂机修炼 挂机暂停'.split(' ');
    el('poses').innerHTML='breathe step stretch yawn sleep eat jump hit alert online train hungry'.split(' ').map((key,i)=>
      `<div><img alt="${labels[i]}" src="../../pet-arena/public/avatars/frames/${pet.key}-f-${key}.webp"><span>${labels[i]}</span></div>`).join('');
  }
  el('lv').textContent = 'Lv.' + level;
  el('stats').innerHTML = [['生命',stats.hp],['攻击',stats.atk],['防御',stats.def],['速度',stats.spd],['升级经验',row.need ?? '满级']]
    .map(([k,v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  el('levels').innerHTML = '<thead><tr><th>等级</th><th>形态</th><th>累计经验</th><th>升级所需</th><th>生命</th><th>攻击</th><th>防御</th><th>速度</th><th>本级新学</th></tr></thead><tbody>' +
    pet.rows.map(r => {
      const a = r[branch];
      const learned = pet.skills.filter(s => s.unlock === r.level).map(s => s.name).join('、');
      return `<tr class="${r === row ? 'active' : ''}"><td>${r.level}</td><td>${caption(a.form)}</td><td>${r.total}</td><td>${r.need ?? '满级'}</td><td>${a.hp}</td><td>${a.atk}</td><td>${a.def}</td><td>${a.spd}</td><td>${learned || '—'}</td></tr>`;
    }).join('') + '</tbody>';
  const weak = Object.keys(strong).filter(k => strong[k].includes(pet.kind));
  el('rules').textContent = `${labels[pet.kind]}系克制${nameList(strong[pet.kind])}，被${nameList(weak)}克制。拟沿用${labels[pet.base]}系成长曲线。通用 16 招沿用游戏数值，本系 8 招为提案。`;
  loadout = row.equipped.slice();
  moves();
}

/** 最多模拟四个技能，切换角色或等级后重算推荐。 */
function moves() {
  const row = pet.rows[Number(el('level').value)-1];
  const names = ids => ids.map(id => pet.skills.find(s => s.id === id).name).join('、') || '空';
  el('slots').textContent = '推荐　' + names(row.equipped) + '　｜　模拟装备　' + names(loadout) + '　·　点击已装技能卸下，再选择替换招式';
  el('moves').innerHTML = pet.skills.map(s => {
    const locked = s.unlock > row.level;
    const chosen = loadout.includes(s.id);
    const url = (s.element === 'normal' ? '../../pet-arena/public/' : '') + s.icon;
    return `<button data-move="${s.id}" class="${locked ? 'locked' : ''}" aria-pressed="${chosen}" ${locked || (!chosen && loadout.length === 4) ? 'disabled' : ''}>
      <img src="${url}" alt=""><b>${s.name} · ${labels[s.element]} · Lv.${s.unlock}</b>
      <small>${locked ? '未解锁' : s.unlock === row.level ? '本级新学' : '已解锁'}${chosen ? ' · 已装' : ''}</small>
      <span>威力 ${s.power}　命中 ${s.accuracy}%　PP ${s.pp}　优先级 ${s.priority}</span>
      <span>${s.desc}　特效 ${s.fx}</span></button>`;
  }).join('');
}
el('moves').onclick = event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const id = button.dataset.move;
  loadout = loadout.includes(id) ? loadout.filter(k => k !== id) : [...loadout, id];
  moves();
};
el('pets').onclick = el('grid').onclick = el('atlas').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { key, stage } = button.dataset;
  if (key) pet = beasts.find(b => b.key === key);
  if (stage) {
    el('level').value = parseInt(stage.slice(2), 10);
    if (stage.startsWith('lv10')) el('branch').value = stage === 'lv10f' ? 'flame' : 'armor';
  }
  if (!el('atlas').hidden) el('all').click();
  show();
};

// 系别对照按攻击方逐行展示，镜像预览不影响方向。
const kinds = Object.keys(strong);
el('matrix').innerHTML = '<tr><th>攻 / 守</th>' + kinds.map(k => '<th>' + labels[k] + '</th>').join('') + '</tr>' +
  kinds.map(k => '<tr><td>' + labels[k] + '</td>' + kinds.map(b => strong[k].includes(b) ?
    '<td class="win">1.5</td>' : strong[b].includes(k) ? '<td class="loss">0.75</td>' : '<td>1</td>').join('') + '</tr>').join('');
el('level').oninput = el('branch').onchange = el('reset').onclick = show;
show();

