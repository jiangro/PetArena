/** 将原画编译为 Windows 多尺寸图标、窗口 PNG 和按库存标识索引的食物精灵。 */
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
const root = path.resolve(__dirname,'..');
const raw = name => path.join(root, 'assets/icons', name + '.png');
const dest = name => path.join(root, 'public', name);

/** 小尺寸用带透明掩码的 32 位 DIB，兼容便携引导程序和高缩放任务栏。 */
function bitmap(rgba, size) {
  const stride = Math.ceil(size / 32) * 4;
  const buf = Buffer.alloc(40 + rgba.length + size * stride);
  buf.writeUInt32LE(40);
  buf.writeUInt32LE(size,4);
  buf.writeUInt32LE(size * 2,8);
  buf.writeUInt16LE(1,12);
  buf.writeUInt16LE(32,14);
  buf.writeUInt32LE(rgba.length,20);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const from = ((size-1-y)*size+x)*4, to = 40+(y*size+x)*4;
    buf[to]=rgba[from+2]; buf[to+1]=rgba[from+1]; buf[to+2]=rgba[from]; buf[to+3]=rgba[from+3];
    if (!rgba[from+3]) buf[40+rgba.length+y*stride+(x>>3)] |= 0x80 >> (x%8);
  }
  return buf;
}

/** 用同一幅应龙原画生成不同缩放级别；ICO 目录中 256 像素用 0 表示。 */
async function buildIcon() {
  const sizes = [16,20,24,32,40,48,64,96,128,256];
  const table = Buffer.alloc(6+16*sizes.length);
  table.writeUInt16LE(1,2);
  table.writeUInt16LE(sizes.length,4);
  const chunks = [table];
  let offset = table.length;
  for (const [i,size] of sizes.entries()) {
    const image = sharp(raw('yinglong')).ensureAlpha().resize(size,size);
    const data = size===256 ? await image.png().toBuffer() : bitmap(await image.raw().toBuffer(),size);
    if (size===256) fs.writeFileSync(dest('yinglong.png'),data);
    const pos = 6+i*16;
    table[pos]=table[pos+1]=size%256;
    table.writeUInt16LE(1,pos+4);
    table.writeUInt16LE(32,pos+6);
    table.writeUInt32LE(data.length,pos+8);
    table.writeUInt32LE(offset,pos+12);
    chunks.push(data);
    offset+=data.length;
  }
  fs.writeFileSync(path.join(root,'build/icon.ico'),Buffer.concat(chunks));
}

/** 以原图透明行列为界拆分图集，保留边缘和高分屏所需的分辨率。 */
async function buildFoods() {
  const ids = ['apple','jerky','milk','nut','spicy','candy','rice','fish','peach','mushroom','bao','honey'];
  const xs = [0,362,725,1086,1448], ys = [0,370,717,1086];
  fs.mkdirSync(dest('foods'),{recursive:true});
  for (const [i,id] of ids.entries()) {
    const x = i%4, y = Math.floor(i/4);
    await sharp(raw('food-atlas')).extract({left:xs[x],top:ys[y],width:xs[x+1]-xs[x],height:ys[y+1]-ys[y]})
      .resize(144,144,{fit:'contain',background:'#00000000'}).webp({quality:94})
      .toFile(dest('foods/'+id+'.webp'));
  }
}

Promise.all([buildIcon(),buildFoods()]).catch(error=>{console.error(error);process.exitCode=1;});
