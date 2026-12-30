/** 将已生成的透明图集拆成游戏标准资源。只在开发时使用 sharp，不引入游戏运行时依赖。 */
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const root=path.resolve(__dirname,'../../previews/shanhai-variant');
const out=path.resolve(__dirname,'../public/avatars/chroma');
const pets=['yinglong','zhuyan','lushu','kuiniu','jiuweihu','bifang'];
const stages=['lv1','lv5','lv10f','lv10d','lv15','lv20','lv30','lv40','lv50'];
const poses='breathe step stretch yawn sleep eat jump hit alert online train hungry'.split(' ');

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

/** 自动裁除透明留白，保留完整轮廓和游戏统一的安全边距。 */
async function pack(image,file,size=256){
  await image.trim({threshold:16,background:'#0000'}).resize(size-16,size-16,{fit:'contain',background:'#0000'})
    .extend({top:8,left:8,right:8,bottom:8,background:'#0000'}).webp({quality:92,alphaQuality:100}).toFile(file);
}

/** 每行分别检测列界。Lv.50 使用已确认的独立 PNG，避免图集再次绘制改变造型。 */
async function sheet(id,frames){
  const file=path.join(root,id+(frames?'-poses.png':'-growth.png'));
  const input=sharp(file);
  const {data,info:{width:w,height:h}}=await input.clone().extractChannel(3).raw().toBuffer({resolveWithObject:true});
  const cols=frames?4:3,rows=Array(h).fill(0);
  for(let i=0;i<data.length;i++)if(data[i]>60)rows[Math.floor(i/w)]++;
  const y=cuts(3,rows);
  for(let row=0;row<3;row++){
    const proj=Array(w).fill(0);
    for(let i=y[row]*w;i<y[row+1]*w;i++)if(data[i]>60)proj[i%w]++;
    const x=cuts(cols,proj);
    for(let col=0;col<cols;col++){
      const key=(frames?poses:stages)[row*cols+col];
      const target=frames?'frames/'+id+'-f-'+key:id+'-'+key;
      const region={left:x[col],top:y[row],width:x[col+1]-x[col],height:y[row+1]-y[row]};
      const image=key==='lv50'?sharp(path.join(root,id+'.png')):input.clone().extract(region);
      // 先物化单格，确保裁边不会在整张图集上执行。
      await pack(sharp(await image.png().toBuffer()),path.join(out,target+'.webp'));
    }
  }
}

/** 逆鳞作为独立材料，称号图标使用已经确认的黑金应龙。 */
async function main(){
  fs.mkdirSync(path.join(out,'frames'),{recursive:true});
  for(const id of pets)for(const frames of [false,true]){
    if(process.argv.includes('--growth')&&frames)continue;
    console.log(id,frames?'动作':'成长');
    await sheet(id,frames);
  }
  await pack(sharp(path.join(root,'scale.png')),path.join(out,'../../items/reverseScale.webp'),128);
  await pack(sharp(path.join(root,'yinglong.png')),path.join(out,'../../items/spectrum.webp'),128);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
