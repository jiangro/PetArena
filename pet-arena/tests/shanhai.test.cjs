/** 只读核对内置资源和纯计算模块，不启动游戏或访问真实存档。 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const esbuild = require('esbuild');
const core = { exports: {} };
const bundle = esbuild.buildSync({
  stdin: {
    contents: "export * from './forms'; export * from './catalog'; export * from './pet';",
    loader: 'ts', resolveDir: path.resolve(__dirname, '../src/core')
  },
  bundle: true, write: false, platform: 'node', format: 'cjs'
});
vm.runInNewContext(bundle.outputFiles[0].text, { module: core });
const { AVATAR_TEMPLATES, BEAST_POSES, STAGE_KEYS, stageAvatar, frameAvatar, moves: SKILLS,
  MAX_LEVEL, skillsFor, stats, createDefaultPet, formOf } = core.exports;

/** 新版透明立绘使用 WebP 扩展头，检查尺寸和透明标记，避免把白底原图误打包。 */
function checkSprite(file) {
  const data = fs.readFileSync(path.join(__dirname, '../public', file));
  assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X', file);
  assert.ok(data[20] & 16, file);
  assert.equal(data.readUIntLE(24, 3) + 1, 256, file);
  assert.equal(data.readUIntLE(27, 3) + 1, 256, file);
}

test('存档编号不变，全部形态、异兽姿态和技能资源齐全', () => {
  const expected = 'mecha-fire mecha-grass mecha-water fluffy-fire fluffy-grass fluffy-water yinglong zhuyan lushu kuiniu jiuweihu bifang zhulong baize taotie qilin hundun';
  assert.equal(AVATAR_TEMPLATES.map(t => t.id).join(' '), expected);
  for (const [index, template] of AVATAR_TEMPLATES.entries()) {
    for (const stage of STAGE_KEYS) checkSprite(stageAvatar(index, stage));
    for (const pose of Object.keys(BEAST_POSES)) checkSprite(frameAvatar(template, pose));
  }
  for (const key of [...SKILLS.map(s => s.id), 'victory', 'defeat']) {
    const icon = fs.readFileSync(path.join(__dirname, '../public/skills', key + '.webp'));
    assert.equal(icon.toString('ascii', 8, 12), 'WEBP', key);
  }
});

// 所有模板始终共享成长阶段，技能只来源于本系与通用池。
test('十七种形象逐级配招和属性限制', () => {
  const {pets, legal, available, recommend} = core.exports;
  assert.equal(SKILLS.length,88);
  assert.equal(SKILLS.filter(s=>s.element==='normal').length,16);
  for(const {id,kind} of pets)for(const branch of ['flame','armor'])for(let level=1;level<=MAX_LEVEL;level++){
    const p = {...createDefaultPet(), templateId:id, element:kind, level, branch:level<10?null:branch};
    const selected = skillsFor(p).map(s=>s.id);
    assert.equal(selected.join(),recommend(id,level).join());
    assert.ok(legal(id,level,selected));
    assert.ok(stats(p).hp>0);
    if(level===10) assert.equal(formOf(p),branch==='armor'?'lv10d':'lv10f');
    if(level===50) assert.equal(available(id,level).length,24);
    for(const s of SKILLS)assert.equal(legal(id,level,[s.id]),s.unlock<=level && (s.element===kind||s.element==='normal'));
  }
});
