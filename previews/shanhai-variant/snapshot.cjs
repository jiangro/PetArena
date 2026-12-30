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

/** 用真实模板编号查询六系技能。旧的三系技能表不含后续加入的通用招式。 */
function snapshot(t) {
  const id = c.AVATAR_TEMPLATES.indexOf(t);
  const skills = c.available(id, c.MAX_LEVEL);
  const rows = [];
  let total = 0;
  const stages = new Set();
  for (let level = 1; level <= c.MAX_LEVEL; level++) {
    const pet = { ...c.createDefaultPet(), templateId: id, element: c.pets[id].kind, level };
    const equipped = c.skillsFor(pet).map(s => s.id);
    assert.ok(c.legal(id, level, equipped));
    const row = { level, total, need: c.expToNext(level), equipped };
    for (const key of ['flame', 'armor']) {
      const hero = c.evolve(pet, key);
      const form = c.formOf(hero);
      stages.add(form);
      row[key] = { form, ...c.stats(hero) };
    }
    rows.push(row);
    total += row.need;
  }
  assert.ok(c.STAGE_KEYS.every(key => stages.has(key)));
  return { key: t.id, name: c.pets[id].name, element: t.element, skills, rows };
}

// 快照只包含公开图鉴资料，不序列化玩家信息。满级经验上限 Infinity 序列化为 null。
const beasts = c.AVATAR_TEMPLATES.filter(t => t.style === 'shanhai').map(snapshot);
assert.equal(beasts.length, 6);
const data = { beasts, poses: c.BEAST_POSES, forms: c.FORMS, labels: c.label };
fs.writeFileSync(path.join(__dirname, 'data.js'),
  '// 由 snapshot.cjs 从游戏规则生成，供异色审核页离线查阅。\nconst catalog = ' + JSON.stringify(data) + ';\n');
