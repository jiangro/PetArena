/** 打包后核对外层便携启动器、内层运行程序和 ASAR，避免只替换某一处图标。 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import asar from '@electron/asar';
import { NtExecutable, NtExecutableResource, Resource } from '../tools/harden/node_modules/resedit/dist/index.js';

const root = fileURLToPath(new URL('../',import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
// 可指定 2.6 维护包，核对旧版资源时不要求带入新版背包。
const legacy = process.argv[2]==='v2.6.2';
const dir = path.join(root, legacy?'release/v2.6.2':config.build.directories.output);
const source = fs.readFileSync(path.join(root,config.build.win.icon));
const expected = new Map();
// 以 ICO 索引中的原始 DIB 或 PNG 数据为准，不依赖系统图标缓存。
for (let i=0; i<source.readUInt16LE(4); i++) {
  const entry=6+16*i, size=source[entry]||256, offset=source.readUInt32LE(entry+12);
  expected.set(size,source.subarray(offset,offset+source.readUInt32LE(entry+8)));
}

/** 对每个尺寸比较实际资源内容，避免桌面大图正确但小尺寸任务栏错误。 */
function verify(file) {
  const exe = NtExecutable.from(fs.readFileSync(path.join(dir,file)),{ignoreCert:true});
  const entries = NtExecutableResource.from(exe).entries;
  const groups = Resource.IconGroupEntry.fromEntries(entries);
  assert.ok(groups.length);
  for (const group of groups) {
    const sizes = new Set();
    for (const item of group.icons) {
      const size = item.width||256;
      const data = entries.find(e=>e.type===3 && e.id===item.iconID && e.lang===group.lang);
      assert.ok(data && expected.has(size) && Buffer.from(data.bin).equals(expected.get(size)),file+' '+size+' 图标不符');
      sizes.add(size);
    }
    assert.deepEqual(sizes,new Set(expected.keys()));
  }
  console.log(file,expected.size,'种尺寸均与应龙图标一致');
}

verify('win-unpacked/'+config.build.productName+'.exe');
verify(config.build.portable.artifactName);
const archive = path.join(dir,'win-unpacked/resources/app.asar');
// 读取打包资源，不加载玩家存档，也不启动游戏。
const foods = fs.readdirSync(path.join(root,'public/foods')).filter(f=>f.endsWith('.webp'));
assert.equal(foods.length,12);
for (const file of ['yinglong.png',...foods.map(f=>'foods/'+f)]) {
  // ASAR 的嵌套资源查找使用当前系统的目录分隔符。
  assert.ok(asar.extractFile(archive,path.join('dist',file)).equals(fs.readFileSync(path.join(root,'public',file))),file);
}
console.log('窗口图标和十二种食物资源验证通过');
// 专属首领不加入宠物列表，直接核对发行包的美术和单机闯关桥接入口。
for (const file of ['baize-boss.webp','zhulong-boss.webp']) {
  assert.ok(asar.extractFile(archive,path.join('dist','avatars',file)).equals(fs.readFileSync(path.join(root,'public','avatars',file))));
}
for (const file of ['main.cjs','preload.cjs']) assert.ok(asar.extractFile(archive,path.join('electron',file)).includes('pve:play'));
console.log('白泽、烛龙与闯关通道验证通过');
if (legacy) {
  assert.ok(asar.listPackage(archive).some(f=>f.endsWith('save-clock.cjs')));
  assert.ok(!asar.listPackage(archive).some(f=>f.includes('items/')));
  console.log('旧版时钟修复模块验证通过');
  process.exit(0);
}
// 对照背包图集切片，避免本地预览正常、正式包漏掉道具。
const items=fs.readdirSync(path.join(root,'public/items')).filter(f=>f.endsWith('.webp'));
assert.equal(items.length,18);
for (const file of items) {
  assert.ok(asar.extractFile(archive,path.join('dist','items',file)).equals(fs.readFileSync(path.join(root,'public','items',file))));
}
console.log('背包与称号图标完整');
