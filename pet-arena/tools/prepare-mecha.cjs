/** 按项目约定打包满级透明立绘。保留完整原图和安全边距，运行端仅加载 WebP。 */
const sharp=require('sharp');
const path=require('node:path'), fs=require('node:fs');
const names='yinglong zhuyan lushu kuiniu jiuweihu bifang zhulong baize taotie qilin hundun'.split(' ');
const out=path.resolve(__dirname,'../public/avatars/armor');
fs.mkdirSync(out,{recursive:true});
/** 逐张检查透明通道，避免含背景的审核图进入正式资源。 */
async function pack(){
  for(const name of names){
    const file=name+'-lv50',src=sharp(path.resolve(__dirname,'../../previews/shanhai-mecha',file+'.png'));
    if(!(await src.metadata()).hasAlpha)throw Error('缺少透明通道：'+name);
    await src.resize(480,480,{fit:'contain',background:'#0000'}).extend({top:16,left:16,right:16,bottom:16,background:'#0000'})
      .webp({quality:94,alphaQuality:100}).toFile(path.join(out,file+'.webp'));
  }
}
pack().catch(error=>{console.error(error);process.exitCode=1;});
