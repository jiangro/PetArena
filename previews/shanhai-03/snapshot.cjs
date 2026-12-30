/** 仅提取现有核心模块中的成长与配招规则，为本地审核生成可离线打开的只读快照。 */
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../pet-arena');
const build = require(require.resolve('esbuild', { paths: [root] }));
const result = build.buildSync({
  stdin: {
    contents: "export * from './forms'; export * from './catalog'; export * from './pet';",
    resolveDir: path.join(root, 'src/core'), loader: 'ts'
  },
  bundle: true, platform: 'node', format: 'cjs', write: false
});
const core = { exports: {} };
require('node:vm').runInNewContext(result.outputFiles[0].text, { module: core });
const c = core.exports;

// 正式接入后仍能重建原审核稿。仅在隔离副本恢复审核时的六系范围，不修改游戏文件。
const originalKinds = ['fire','water','grass','bolt','ice','wind'];
c.types.splice(originalKinds.length);
c.pets.splice(12);
c.moves.splice(0,c.moves.length,...c.moves.filter(s => s.element==='normal'||originalKinds.includes(s.element)));
for(const k of originalKinds)c.strong[k]=c.strong[k].filter(b => originalKinds.includes(b));
// 在隔离的内存副本里试排九系。保留旧六系的每一组倍率，不加载玩家存档。
const extra = { dark: '暗', light: '光', metal: '金' };
const labels = { ...c.label, ...extra };
const append = { fire: 'dark', water: 'dark', grass: 'metal', ice: 'metal', bolt: 'light', wind: 'light' };
const strong = {
  ...Object.fromEntries(c.types.map(k => [k, [...c.strong[k], append[k]]])),
  dark: ['light', 'grass', 'wind'], light: ['metal', 'fire', 'ice'], metal: ['dark', 'water', 'bolt']
};
const kinds = Object.keys(strong);
assert.equal(kinds.length, 9);
for (const a of kinds) {
  assert.equal(new Set(strong[a]).size, 3);
  assert.equal(kinds.filter(b => strong[b].includes(a)).length, 3);
  for (const b of kinds) {
    assert.ok(!(strong[a].includes(b) && strong[b].includes(a)));
    if (c.types.includes(a) && c.types.includes(b)) {
      assert.equal(strong[a].includes(b) ? 1.5 : strong[b].includes(a) ? .75 : 1, c.multiplier(a, b));
    }
  }
}

// 新系以现有三套成长曲线作基准。每系六招直接攻击、两招战术技，图标顺序与图集一致。
const proposals = {
  dark: ['fire', '幽夜', '夜珠 裂影爪 蚀日 双月刃 归墟涡 暗星坠 永夜轮 终焉·吞天',
    [40, 95, 6, '命中后目标防御降低 25%，持续 2 回合。'],
    [80, 90, 4, '命中后目标速度降低 40%，持续 2 回合。']],
  light: ['grass', '晨曦', '明珠 曙光 露华 光弧 凝辉 流羽 天门开 终焉·瑞兽降临',
    [0, 100, 3, '自身连续 3 回合恢复最大生命的 8%。'],
    [0, 100, 4, '自身获得最大生命 20% 的护盾，持续 2 回合。']],
  metal: ['water', '金鸣', '碎金 钺击 铜甲 断岳斩 锁魂齿 千锋 洪钟震 终焉·万鼎归炉',
    [0, 100, 4, '自身获得最大生命 20% 的护盾，持续 2 回合。'],
    [80, 90, 4, '命中后目标攻击降低 20%，持续 2 回合。']]
};
const original = c.moves.slice();
assert.equal(original.length, 64);
let icon = 0;
for (const [kind, [base, weather, names, first, second]] of Object.entries(proposals)) {
  const list = original.filter(m => m.element === base);
  assert.equal(list.length, 8);
  list.forEach((s, i) => {
    const id = kind + 'Lv' + s.unlock;
    const [power, accuracy, pp, desc] = (s.unlock === 10 ? first : s.unlock === 20 ? second : null)
      ?? [s.power, s.accuracy, s.pp, labels[kind] + '系直接攻击。'];
    const climate = [10, 20, 35].includes(s.unlock) ? ' 策略对战命中时启动「' + weather + '」3 回合。' : '';
    c.moves.push({ id, element: kind, name: names.split(' ')[i], unlock: s.unlock, power, accuracy,
      pp, priority: 0, target: power ? 'enemy' : 'self', desc: desc + climate, fx: id,
      icon: 'skills/' + (++icon) + '.png' });
  });
}
c.moves.sort((a, b) => a.unlock - b.unlock);
assert.equal(new Set(c.moves.map(m => m.id)).size, 88);

// 模板编号仅在快照里追加，确保配招推荐和合法性仍使用项目函数，面板数值借用原有曲线。
const roster = [
  ['zhulong', '烛龙', 'dark', '烛照', '首次登场召来 3 回合幽夜。', '赤鳞衔日，长夜随行', '#ff926a'],
  ['baize', '白泽', 'light', '洞察', '每局首次受到负面状态时，抵消该状态，仍承受直接伤害。', '白鬃玉佩，金角生云', '#83e2c4'],
  ['taotie', '饕餮', 'metal', '吞川', '半血及以下首次直接攻击造成失血后，恢复最大生命的 12%。', '铜纹卷角，巨口吞川', '#5edcec'],
  ['qilin', '麒麟', 'light', '踏瑞', '每局首次使用辅助招式后，自身速度提升 30%，持续 2 回合。', '金鳞映日，踏云而来', '#ffd27c'],
  ['hundun', '混沌', 'dark', '无相', '首次登场清除当前天气。若无天气也消耗此次机会。', '星涡藏面，四翼旋空', '#bba6ff']
];
const beasts = roster.map(([key, name, kind, trait, passive, motto, tint]) => {
  const id = c.pets.length;
  c.pets.push({ id, kind, name });
  const [base, weather] = proposals[kind];
  const skills = c.available(id, c.MAX_LEVEL);
  assert.equal(skills.length, 24);
  const rows = [];
  let total = 0;
  const stages = new Set();
  for (let level = 1; level <= c.MAX_LEVEL; level++) {
    const pet = { ...c.createDefaultPet(), templateId: id, element: base, level };
    const equipped = c.recommend(id, level);
    assert.ok(c.legal(id, level, equipped));
    const row = { level, total, need: c.expToNext(level), equipped };
    for (const branch of ['flame', 'armor']) {
      const hero = c.evolve(pet, branch);
      const form = c.formOf(hero);
      stages.add(form);
      row[branch] = { form, ...c.stats(hero) };
    }
    rows.push(row);
    total += row.need;
  }
  assert.deepEqual([...stages], [...c.STAGE_KEYS]);
  return { key, name, kind, trait, passive, motto, tint, base, weather, skills, rows };
});
const data = { beasts, strong, labels, forms: c.FORMS, stages: c.STAGE_KEYS };
fs.writeFileSync(path.join(__dirname, 'data.js'),
  '// 由 snapshot.cjs 生成，九系与新技能为审核提案。\nconst catalog = ' + JSON.stringify(data) + ';\n');
console.log('已校验九系克制、88 招、五只各 50 级双分支。');

