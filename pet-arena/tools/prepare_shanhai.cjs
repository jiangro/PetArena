/** 编译已确认的山海图集。仅开发时需要 sharp，游戏包直接读取 WebP，不依赖原图或额外模块。 */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const source = path.resolve(__dirname, '../../previews/shanhai');
const atlasCell = require(path.join(source, 'atlas.js'));
const output = path.resolve(__dirname, '../public');
const stages = 'lv1 lv5 lv10f lv10d lv15 lv20 lv30 lv40 lv50'.split(' ');
const frames = 'breathe step stretch yawn sleep eat jump hit alert online train hungry'.split(' ');
const icons = 'water surge whirl tidal chasm finalTide spark flame burst core purgatory finalFlame vine hammer thorn maul canopy finalBloom tackle claw break meteor victory defeat'.split(' ');

/** 画格交界处按审核稿的分段线取样，避免另一只宠物的尾巴出现在透明边缘。 */
function boundary(border, y) {
  for (let i = 1; i < border.length; i++) {
    const [x1, y1] = border[i - 1], [x2, y2] = border[i];
    if (y < y2) return x1 + (x2 - x1) * (y - y1) / (y2 - y1);
  }
  return border.at(-1)[0];
}

/** 按白底连通区域生成游戏精灵的透明通道。保留白色鬃毛、羽翼和眼睛高光。 */
function sprite(data, cell, index) {
  const { width, height, border, x, y } = cell;
  // 九尾狐的白色皮毛也有大块亮部，只有更均匀的高亮区域才视为背景。
  const whiteRatio = cell.url?.includes('jiuweihu') ? 0.69 : 0.42;
  // 第一批分界只出现在后两列，第二批由图集明确指出保留哪侧。
  const keepLeft = cell.keepLeft ?? (index % 3 === 1);
  const area = width * height;
  const queue = new Int32Array(area);
  const seen = new Uint8Array(area);
  let tail = 0;
  // 先识别近白连通域，再区分白底、闭合的镂空和角色自身的高光。
  function visit(i) {
    const p = 4 * i;
    if (seen[i] || !data[p + 3] || Math.min(data[p], data[p + 1], data[p + 2]) < 244) return;
    seen[i] = 1;
    queue[tail++] = i;
  }
  for (let row = 0; row < height; row++) {
    const line = border && boundary(border, row + y);
    for (let col = 0; col < width; col++) {
      const i = row * width + col, p = i * 4;
      if (border && (keepLeft ? x + col >= line : x + col < line)) data[p+3] = 0;
    }
  }
  for (let start = 0; start < area; start++) {
    tail = 0;
    visit(start);
    let edge = false, white = 0;
    for (let head = 0; head < tail; head++) {
      const i = queue[head], p = 4*i;
      if (Math.min(data[p], data[p+1], data[p+2]) >= 251) white++;
      if (i < width || i >= area-width || i % width === 0 || i % width === width-1) edge = true;
      if (i >= width) visit(i - width);
      if (i + width < area) visit(i + width);
      if (i % width) visit(i - 1);
      if (i % width < width - 1) visit(i + 1);
    }
    // 留下眼睛和鳞片上的细小光点，去掉尾环、翼尖与云纹之间大块均匀的白底。
    if (edge || (white >= 20 && white > tail * whiteRatio)) {
      for (let k = 0; k < tail; k++) data[4*queue[k]+3] = 0;
    }
  }
  return sharp(data, { raw: { width, height, channels: 4 } })
    .trim({ threshold: 5 }).resize(240, 240, { fit: 'contain', background: '#0000' })
    .extend({ top: 8, left: 8, right: 8, bottom: 8, background: '#0000' });
}

/** 每张图集只解码一次，技能保持方形底图，宠物沿用 256 像素透明规格。 */
async function compile(file, keys, dir, prefix, atlas = atlasCell, root = source) {
  const target = path.join(output, dir);
  fs.mkdirSync(target, { recursive: true });
  const sheet = sharp(path.join(root, atlas(file, 0).url || file + '.png')).ensureAlpha();
  const { data, info } = await sheet.raw().toBuffer({ resolveWithObject: true });
  for (const [i, key] of keys.entries()) {
    const cell = atlas(file, i);
    const { w, x, y, width, height } = cell;
    if (w !== info.width || y + height > info.height) throw new Error('图集尺寸不匹配 ' + file);
    const pixels = Buffer.alloc(width * height * 4);
    for (let r = 0; r < height; r++) {
      const offset = ((y+r)*w+x)*4;
      data.copy(pixels, r*width*4, offset, offset+width*4);
    }
    const image = file === 'skills'
      ? sharp(pixels, { raw: { width, height, channels: 4 } }).resize(96, 96)
      : sprite(pixels, cell, i);
    await image.webp({ quality: 92 }).toFile(path.join(target, prefix + key + '.webp'));
  }
}

/** 模板顺序与存档编号无关，这里只按稳定的文件名写入新增资源。 */
async function main() {
  // 单独构建第二批，避免重新编码已发布的第一批资源。
  if (process.argv.includes('--second')) {
    const root = path.resolve(__dirname, '../../previews/shanhai-02');
    const atlas = require(path.join(root, 'review/atlas.js'));
    for (const id of ['kuiniu', 'jiuweihu', 'bifang']) {
      await compile(id, stages, 'avatars', id + '-', atlas, root);
      await compile(id + '-actions', frames, 'avatars/frames', id + '-f-', atlas, root);
    }
    return;
  }
  for (const id of ['yinglong', 'zhuyan', 'lushu']) {
    await compile(id, stages, 'avatars', id + '-');
    await compile(id + '-actions', frames, 'avatars/frames', id + '-f-');
  }
  await compile('skills', icons, 'skills', '');
}
main().catch(err => { console.error(err); process.exitCode = 1; });
