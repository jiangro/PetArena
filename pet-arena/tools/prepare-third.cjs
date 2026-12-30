/** 将第三卷审核素材打包成客户端资源。只写五只原色宠物和新增的 24 招。 */
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname,'../../previews/shanhai-03');
const avatars = path.resolve(__dirname,'../public/avatars');
const names = ['zhulong','baize','taotie','qilin','hundun'];
const poses = 'breathe step stretch yawn sleep eat jump hit alert online train hungry'.split(' ');
const stages = 'lv1 lv5 lv10f lv10d lv15 lv20 lv30 lv40 lv50'.split(' ');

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


/** 统一保留八像素安全区，白泽使用审核页与原六宠的透明度曲线去除底雾。 */
async function pack(input,name,target) {
  let image=sharp(input);
  if(name==='baize' && target!=='baize-lv50'){
    const curve=[0,0,0,.006,.035,.12,.32,.62,.85,.96,1,1,1];
    const {data,info}=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true});
    for(let i=3;i<data.length;i+=4){
      const pos=data[i]*12/255,k=Math.min(11,Math.floor(pos));
      data[i]=Math.round(255*(curve[k]+(curve[k+1]-curve[k])*(pos-k)));
    }
    image=sharp(data,{raw:info});
  }
  await image.trim({threshold:16,background:'#0000'}).resize(240,240,{fit:'contain',background:'#0000'})
    .extend({top:8,left:8,right:8,bottom:8,background:'#0000'})
    .webp({quality:94,alphaQuality:100}).toFile(path.join(avatars,target+'.webp'));
}

/** 动作与状态按每行四格拆分。沿各行独立计算的透明缝切割，避免切到尾部。 */
async function frames(name){
  const image=sharp(path.join(root,name+'-poses.png'));
  const {data,info:{width:w,height:h}}=await image.clone().extractChannel(3).raw().toBuffer({resolveWithObject:true});
  const rows=Array(h).fill(0);
  for(let i=0;i<data.length;i++)if(data[i]>80)rows[Math.floor(i/w)]++;
  const y=cuts(3,rows);
  for(let r=0;r<3;r++){
    const columns=Array(w).fill(0);
    for(let i=y[r]*w;i<y[r+1]*w;i++)if(data[i]>80)columns[i%w]++;
    const x=cuts(4,columns);
    for(let j=0;j<4;j++){
      const cell=await image.clone().extract({left:x[j],top:y[r],width:x[j+1]-x[j],height:y[r+1]-y[r]}).png().toBuffer();
      await pack(cell,name,'frames/'+name+'-f-'+poses[4*r+j]);
    }
  }
}

/** 图标文件名与招式标识一致，审核图集中的排序独立于模板顺序。 */
async function main(){
  const only=process.argv.slice(2);
  if(!only.length||only.includes('icons')){
    let index=0;
    for(const type of ['dark','light','metal'])for(const lv of [1,5,10,15,20,25,35,45]){
      await sharp(path.join(root,'skills',++index+'.png')).resize(96,96).webp({quality:94})
        .toFile(path.join(avatars,'../skills',type+'Lv'+lv+'.webp'));
    }
  }
  for(const name of names){
    if(only.length&&!only.includes(name))continue;
    console.log(name);
    for(const stage of stages){
      const key=name+'-'+stage;
      await pack(path.join(root,'art',key+'.webp'),name,key);
    }
    await frames(name);
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
