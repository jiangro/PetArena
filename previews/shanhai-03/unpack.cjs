/** 仅拆分审核图集，输出至本预览目录，不覆盖游戏素材。 */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const stages = ['lv1','lv5','lv10f','lv10d','lv15','lv20','lv30','lv40','lv50'];
const names = ['zhulong','baize','taotie','qilin','hundun'];

/** 在预期行列附近选取穿过最少非透明像素的缝隙，避免按固定等分线切掉角与尾巴。 */
function cuts(count,projection){
  const span=projection.length/count;
  const edges=[0];
  for(let i=1;i<count;i++){
    const center=span*i;
    let best=Infinity, pos=0;
    for(let k=Math.floor(center-span*.24);k<center+span*.24;k++){
      const score=projection[k]+projection[k-1]+projection[k+1]+Math.abs(k-center)/span;
      if(score<best){best=score;pos=k;}
    }
    if(best>30)throw Error('图集边缘需要人工复核 '+JSON.stringify([center,best]));
    edges.push(pos);
  }
  return [...edges,projection.length];
}


/** 每一行独立识别透明间隔，首领的满级原图按字节复制。 */
async function unpack(name) {
  // 混沌首稿末列留白不足，白泽首稿底雾过重，两者均取第二稿。
  const file = path.join(__dirname, (['baize','hundun'].includes(name) ? name + '-v2' : name) + '.png');
  const input = sharp(file);
  const { data, info: { width: w, height: h } } = await input.clone().extractChannel(3).raw().toBuffer({resolveWithObject: true});
  const rows = Array(h).fill(0);
  for (let i = 0; i < data.length; i++) if (data[i] > 60) rows[Math.floor(i / w)]++;
  const y = cuts(3, rows);
  for (let r = 0; r < 3; r++) {
    const cols = Array(w).fill(0);
    for (let i = y[r] * w; i < y[r+1] * w; i++) if (data[i] > 60) cols[i % w]++;
    const x = cuts(3, cols);
    console.log(name, y[r], y[r+1], x);
    for (let j = 0; j < 3; j++) {
      const stage = stages[r * 3 + j];
      const to = path.join(__dirname, 'art', name + '-' + stage + '.webp');
      if (stage === 'lv50' && ['zhulong', 'baize'].includes(name)) {
        fs.copyFileSync(path.join(__dirname, '../../pet-arena/public/avatars', name + '-boss.webp'), to);
        continue;
      }
      const cell = await input.clone().extract({ left: x[j], top: y[r], width: x[j+1]-x[j], height: y[r+1]-y[r] }).png().toBuffer();
      await sharp(cell).trim({threshold: name === 'baize' ? 70 : 12, background: '#0000'})
        .extend({top: 8, left: 8, right: 8, bottom: 8, background: '#0000'})
        .webp({lossless: true}).toFile(to);
    }
  }
}

/** 技能图按从左至右、从上至下的顺序编号。 */
async function icons() {
  const input = sharp(path.join(__dirname, 'icons.png'));
  const { width, height } = await input.metadata();
  for (let i = 0; i < 24; i++) {
    const x = i % 6, y = Math.floor(i / 6);
    const left = Math.round(width*x/6), top = Math.round(height*y/4);
    await input.clone().extract({left,top,width: Math.round(width*(x+1)/6)-left,height: Math.round(height*(y+1)/4)-top})
      .png().toFile(path.join(__dirname,'skills', (i+1)+'.png'));
  }
}

/** 允许单独重拆一张，便于核对新到的图集。 */
async function main() {
  for (const dir of ['art', 'skills']) fs.mkdirSync(path.join(__dirname, dir), {recursive:true});
  for (const name of [...names,'icons']) {
    if (process.argv.length > 2 && !process.argv.includes(name)) continue;
    if (name === 'icons') await icons();
    else await unpack(name);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });


