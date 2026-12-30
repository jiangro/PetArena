/** 只读取图集透明度，按行寻找空白切线。输出网页取景坐标，不重写原图。 */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const names = ['mecha-fire','mecha-grass','mecha-water','fluffy-fire','fluffy-grass','fluffy-water'];
const sheets = {};
/** 以可见主体为基准，寻找最接近均等网格的宽间隙。 */
function cuts(counts,n) {
  const a=[0];
  for(let j=1;j<n;j++) {
    const ideal=j*counts.length/n;
    let best=Infinity,cut=Math.round(ideal);
    for(let p=Math.round(ideal-counts.length/n*.26);p<ideal+counts.length/n*.26;p++){
      let space=0;
      while(space<=36&&!counts[p-space]&&!counts[p+space])space++;
      const weight=counts[p]*100+counts[p-1]*5+counts[p+1]*5+Math.abs(p-ideal)*.10-space;
      if(weight<best){best=weight;cut=p;}
    }
    a.push(cut);
  }
  return a.concat(counts.length);
}
/** 确保余光和浅色边缘处在裁切范围内，保留原始宽高比。 */
async function measure(name) {
  const {data,info:{width:w,height:h}}=await sharp(path.join(__dirname,name+'.png')).extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
  const columns=name.endsWith('-actions')?4:3;
  const rows=new Uint16Array(h),grid=[];
  for(let p=0;p<data.length;p++)if(data[p]>161)rows[Math.floor(p/w)]++;
  const ys=cuts(rows,3);
  const warnings=[];
  for(let j=0;j<3;j++){
    const top=ys[j],bottom=ys[j+1];
    const cols=new Uint16Array(w);
    for(let y=top;y<bottom;y++)for(let x=0;x<w;x++)if(data[y*w+x]>161)cols[x]++;
    const xs=cuts(cols,columns);
    for(let k=0;k<columns;k++){
      const left=xs[k],right=xs[k+1];
      let x0=w,x1=0,y0=h,y1=0,count=0,edge=0;
      for(let y=top;y<bottom;y++)for(let x=left;x<right;x++) {
        if(data[y*w+x]<139)continue;
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
        if(x===left||x===right-1||y===top||y===bottom-1)edge++;
        count++;
      }
      if(count<4000||edge)warnings.push([grid.length+1,count,edge]);
      const x=Math.max(left,x0-6),y=Math.max(top,y0-6);
      grid.push([x,y,Math.min(right,x1+7)-x,Math.min(bottom,y1+7)-y]);
    }
  }
  console.log(name,w,h,ys,'边缘检查',JSON.stringify(warnings));
  // 白底、缺失画格或主体被截断时拒绝更新取景表，避免把坏图误当成合格稿。
  if(warnings.length)throw new Error(name+' 的透明边界异常，请检查原图');
  sheets[name]={w,h,grid};
}
(async()=>{
  for(const id of names)for(const suffix of ['','-actions']){
    const name=id+suffix;
    await measure(name);
  }
  fs.writeFileSync(path.join(__dirname,'atlas.js'),'// 画格按审核原图坐标存储，不依赖游戏资源目录。\nconst ATLAS = '+JSON.stringify(sheets)+';\n');
})().catch(e=>{console.error(e);process.exitCode=1;});
