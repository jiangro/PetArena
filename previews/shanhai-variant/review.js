// 视觉方向与试炼文案仅供审核。六只异兽按稳定模板标识绑定，名字和展示顺序不参与判断。
const concepts = {
  yinglong: ['黑金应龙', '玄鳞鎏金', '#ffce69', '#ac773f', '#283047', '逆流破晓 · 击破应龙的觉醒护盾'],
  zhuyan: ['幽冥朱厌', '霜鬃冥焰', '#dda6ff', '#9c51e7', '#46304d', '冥焰回响 · 抵挡朱厌狂暴后的攻击'],
  lushu: ['星月鹿蜀', '月白星蓝', '#b8d9ff', '#7674ec', '#172a63', '逐星踏月 · 对变换属性的白泽打出克制'],
  kuiniu: ['赤金夔牛', '朱砂金雷', '#ffca70', '#ec5530', '#791a10', '金鼓震天 · 防御夔牛蓄力后的雷击'],
  jiuweihu: ['樱雪九尾', '樱粉霜白', '#fff3ed', '#ffafc8', '#d74072', '樱落无痕 · 破除幻象后命中九尾狐本体'],
  bifang: ['流光毕方', '虹羽流青', '#71f3e5', '#546af0', '#ce4cbd', '流光净羽 · 净化毕方施加的灼烧']
};
const get = id => document.getElementById(id);
const base = '../../pet-arena/public/';
const { beasts, poses, forms, labels } = catalog;
const collection = new Map();
let pet = beasts[0];
let stock = 1;
let loadout = [];

/** 按模板读取进化状态。锁定时不创建记录，图鉴预览不会解锁。 */
function update(message = '') {
  const key = pet.key;
  const [name, palette, accent, middle, dark, goal] = concepts[key];
  const state = collection.get(key);
  document.body.style.setProperty('--accent', accent);
  document.body.style.setProperty('--middle', middle);
  get('gallery').innerHTML = beasts.map(b => {
    const info = collection.get(b.key);
    return `<button data-key="${b.key}" aria-pressed="${b === pet}">
      <img src="${b.key}.png" alt=""><span>${concepts[b.key][0]}<em>${b.element}系 · ${info?.trial ? '已试炼' : info ? '已进化' : '未进化'}</em></span></button>`;
  }).join('');
  const original = base + 'avatars/' + key + '-lv50.webp';
  const variant = key + '.png';
  for (const [id, url, alt] of [['original', original, pet.name], ['variant', variant, name]]) {
    const link = get(id);
    link.href = link.firstElementChild.src = url;
    link.firstElementChild.alt = alt;
  }
  get('oldName').textContent = pet.name + ' · 原色';
  get('newName').textContent = name + ' · 异色稿';
  get('palette').innerHTML = [dark, middle, accent].map(c => `<i style="background:${c}"></i>`).join('') + '　' + palette;
  get('stock').textContent = stock;
  get('progress').textContent = `图鉴 ${collection.size}/6　${collection.size === beasts.length ? '称号 · 六相归一' : '集齐获限定称号'}`;
  get('current').textContent = (state?.active ? name : pet.name + ' · 原色') + (state ? '　已永久解锁' : '　未进化');
  get('equipped').src = state?.active ? variant : original;
  get('equipped').alt = state?.active ? name : pet.name;
  get('trialText').textContent = state?.trial ? '专属光环与入场动画已解锁（演示）' : goal + '并获胜';
  get('devour').textContent = state ? (state.active ? '切回原色' : '启用异色') : pet.name + '吞噬 1 枚';
  get('devour').disabled = !state && !stock;
  get('trial').disabled = !state || state.trial;
  get('notice').textContent = message || (!state && !stock ? '逆鳞不足。模拟再登顶可获得 1 枚。' : '吞噬即进化，专属试炼另解锁光环与入场动画。');
}

// 只在本页模拟扣减与切色。已解锁的宠物切色不会再走扣减分支。
get('devour').onclick = () => {
  const state = collection.get(pet.key);
  if (state) {
    state.active = !state.active;
    update('已免费切换。其他宠物的选择保持不变。');
  } else if (stock > 0) {
    stock--;
    collection.set(pet.key, { active: true, trial: false });
    update('已消耗 1 枚，仅 ' + pet.name + ' 完成进化。可在上方切换其他宠物。');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      get('equipped').animate([{ opacity: 0 }, { opacity: 1, filter: 'brightness(1.8)' }, { filter: 'none' }], 700);
    }
  }
};
get('trial').onclick = () => {
  const state = collection.get(pet.key);
  if (!state || state.trial) return;
  state.trial = true;
  update('模拟试炼通过，仅该宠获得特效资格。');
};
get('tower').onclick = () => {
  stock++;
  update('模拟新一轮击败百层烛龙，烛龙逆鳞 +1。');
};
get('reset').onclick = () => {
  collection.clear();
  stock = 1;
  update('已重置本页演示。');
};
get('gallery').onclick = event => {
  const next = beasts.find(b => b.key === event.target.closest('button')?.dataset.key);
  if (!next || next === pet) return;
  pet = next;
  update();
  reference();
};
// 总览可以直接定位到单只宠物，仍然使用同一份演示背包。
get('atlas').innerHTML = beasts.map(b =>
  `<button data-key="${b.key}" style="--tint:${concepts[b.key][3]}">
    <img src="${b.key}.png" alt=""><span>${concepts[b.key][0]}</span>
    <em>${b.element}系　·　Lv.50</em></button>`).join('');
get('atlas').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  get('overview').click();
  get('gallery').querySelector(`[data-key="${button.dataset.key}"]`).click();
};
for (const mode of ['overview', 'light', 'mirror', 'mini']) {
  get(mode).onclick = () => get(mode).setAttribute('aria-pressed', document.body.classList.toggle(mode));
}

/** 展示真实的逐级属性、原色动作和状态图。切换阶段或模板后回到该级的推荐配招。 */
function reference() {
  if (!get('reference').open) return;
  const row = pet.rows[Number(get('level').value) - 1];
  const stat = row[get('branch').value];
  const sprite = base + 'avatars/' + pet.key + '-' + stat.form + '.webp';
  get('levelLabel').textContent = 'Lv.' + row.level;
  get('stats').innerHTML = `<img src="${sprite}" alt="原色"><div><b>${forms[stat.form].label} · ${pet.element}系</b>
    <p>生命 ${stat.hp}　攻击 ${stat.atk}　防御 ${stat.def}　速度 ${stat.spd}</p>
    <p>累计经验 ${row.total}　下级所需 ${row.need ?? '已满级'}　${row.level === 50 ? '异色见上方' : '异色待绘制'}</p></div>`;
  const frames = Object.entries(poses).map(([id, title]) =>
    `<figure><img src="${base}avatars/frames/${pet.key}-f-${id}.webp" alt=""><figcaption>${title}</figcaption></figure>`);
  get('poses').innerHTML = frames.slice(0, 9).join('');
  get('states').innerHTML = frames.slice(9).join('');
  loadout = row.equipped.slice();
  showMoves();
}

/** 只允许本模板已学技能参与预览。标出本级新学、推荐和当前模拟装备的区别。 */
function showMoves() {
  const row = pet.rows[Number(get('level').value) - 1];
  const names = ids => ids.map(id => pet.skills.find(s => s.id === id).name).join('、');
  get('slots').textContent = '推荐　' + names(row.equipped) + '　｜　模拟装备　' + (names(loadout) || '空') + (loadout.length === 4 ? '（已满，先卸下一招）' : '');
  get('moves').innerHTML = pet.skills.map(s => {
    const locked = s.unlock > row.level;
    const chosen = loadout.includes(s.id);
    return `<button data-move="${s.id}" aria-pressed="${chosen}" ${locked || (!chosen && loadout.length === 4) ? 'disabled' : ''}>
      <img src="${base + s.icon}" alt=""><b>${s.name} · ${labels[s.element]} · Lv.${s.unlock}</b>
      <small>${locked ? '未解锁' : s.unlock === row.level ? '本级新学' : '已解锁'}${chosen ? ' · 已装' : ''}</small>
      <span>威力 ${s.power}　命中 ${s.accuracy}%　PP ${s.pp}　优先级 ${s.priority}</span>
      <span>${s.desc}　特效 ${s.fx}</span></button>`;
  }).join('');
}
get('moves').onclick = event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const id = button.dataset.move;
  loadout = loadout.includes(id) ? loadout.filter(k => k !== id) : [...loadout, id];
  showMoves();
};
get('reference').ontoggle = get('level').oninput = get('branch').onchange = reference;
update();
