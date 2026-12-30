/** 将已确认的透明图集编译为正式版 WebP，保留审核页所用的原版对照稿。 */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname,'../../previews');
const source = path.join(root,'core-six');
const dest = path.resolve(__dirname,'../public/avatars');
const skills = path.resolve(__dirname,'../public/skills');
const atlas = JSON.parse(fs.readFileSync(path.join(source,'atlas.js'),'utf8').split('const ATLAS = ')[1].split(';')[0]);
const stages = 'lv1 lv5 lv10f lv10d lv15 lv20 lv30 lv40 lv50'.split(' ');
const frames = 'breathe step stretch yawn sleep eat jump hit alert online train hungry'.split(' ');
// 使用审核页显示时的同一透明度曲线，消除轮廓外的低浓度底雾。
const curve = [0,0,0,.006,.035,.12,.32,.62,.85,.96,1,1,1];
const alpha = Array.from({length:256},(_,v)=>{
  const p=v/255*12, k=Math.min(11,Math.floor(p));
  return Math.round(255*(curve[k]+(curve[k+1]-curve[k])*(p-k)));
});
/** 原缩略图、立绘与动作帧首次编译前各归档一次，重复构建不会污染对照稿。 */
function backup(name) {
  const file=path.join(dest,name), copy=path.join(source,'original',name);
  if (fs.existsSync(file)&&!fs.existsSync(copy)) fs.copyFileSync(file,copy,fs.constants.COPYFILE_EXCL);
}
async function sprite(key) {
  const {w,h,grid}=atlas[key], action=key.endsWith('-actions');
  const labels=action?frames:stages, id=key.replace(/-actions$/,'');
  const {data,info}=await sharp(path.join(source,key+'.png')).raw().toBuffer({resolveWithObject:true});
  if(info.channels!==4||info.width!==w||info.height!==h||grid.length!==labels.length)throw Error(key);
  for(let p=3;p<data.length;p+=4)data[p]=alpha[data[p]];
  for(const [i,[left,top,width,height]] of grid.entries()){
    const name=(action?'frames/'+id+'-f-':id+'-')+labels[i]+'.webp';
    backup(name);
    await sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left,top,width,height})
      .resize(240,240,{fit:'contain',background:'#0000'}).extend({top:8,left:8,right:8,bottom:8,background:'#0000'})
      .webp({quality:94,alphaQuality:100}).toFile(path.join(dest,name));
    if(!action&&i===0){
      backup(id+'.webp');
      fs.copyFileSync(path.join(dest,name),path.join(dest,id+'.webp'));
    }
  }
}
/** 按审核版图集坐标导出新增图标，旧版 22 招继续使用独立图标。 */
async function icons() {
  const groups=[
    ['skills-v24/new-skills.png','guard focus double heal awe fort counter purge rage ram last unity brand bubble seed volt chill swift blaze rain renew shock freeze breeze'.split(' ')],
    ['shanhai-02/review/skills.png',['ice','bolt','wind'].flatMap(k=>[1,5,15,25,35,45].map(l=>k+'Lv'+l))]
  ];
  for(const [file,keys] of groups)for(const [i,key] of keys.entries()){
    const fresh=keys.length===24, width=fresh?242:274;
    const left=fresh?7+i%6*256:13+i%6*295, top=fresh?7+Math.floor(i/6)*256:[13,306,601][Math.floor(i/6)];
    await sharp(path.join(root,file)).extract({left,top,width,height:width}).resize(96,96)
      .webp({quality:94}).toFile(path.join(skills,key+'.webp'));
  }
  fs.copyFileSync(path.join(root,'skills-v24/spirit-atlas.png'),path.join(skills,'spirit-atlas.png'));
}
(async()=>{
  fs.mkdirSync(path.join(source,'original/frames'),{recursive:true});
  for(const key of Object.keys(atlas))await sprite(key);
  await icons();
})().catch(e=>{console.error(e);process.exitCode=1;});
