/** 新稿的源文件与各排留白边界。旧稿仅留作对照，不参与新图鉴。 */
const sheets = {
  kuiniu: [[0,401,795,1254],[0,405,818,1254],[0,399,811,1254],[0,357,739,1254]],
  jiuweihu: [[0,411,800,1254],[0,420,823,1254],[0,400,809,1254],[0,361,731,1254]],
  bifang: [[0,407,790,1254],[0,410,818,1254],[0,409,799,1254],[0,372,751,1254]]
};
/** 图鉴直接使用原画，每次只定位所选阶段的范围。 */
function source(file) {
  return 'review/' + file + (['kuiniu','bifang','bifang-actions'].includes(file) ? '-v2' : '') + '.png';
}

/** 已有四个通用技能继续使用第一批图鉴的图标。 */
function atlasCell(file, i) {
  if (file === 'skills') {
    if (i >= 18) return { url:'../shanhai/skills.png',w:1536,x:10+(i-18)*256,y:774,width:235,height:235 };
    return { url:source(file), w:1774, x:10+(i%6)*295, y:[10,302,596][Math.floor(i/6)], width:281, height:280 };
  }
  if (file.endsWith('-actions')) {
    const col = i % 4, row = Math.floor(i/4);
    // 毕方在线状态的翅尖贴着原边界，利用左侧留白保留透明边缘。
    const xs = [0,file === 'bifang-actions' && row === 2 ? 369 : 378,719,1088,1448], ys = [0,350,706,1086];
    return { url:source(file), w:1448, x:xs[col], y:ys[row], width:xs[col+1]-xs[col], height:ys[row+1]-ys[row] };
  }
  const row = Math.floor(i/3), col = i%3, xs = sheets[file][row], ys = sheets[file][3];
  let x = xs[col], width = xs[col+1]-x, border = null;
  // 夔牛的尾焰与披带占用不同高度，沿空隙分别保留两侧完整轮廓。
  if (file === 'kuiniu' && row === 2 && col < 2) {
    border = [[406,739],[406,976],[394,1010],[394,1254]];
    if (col === 0) width = 408;
    else { x = 392; width = xs[2] - x; }
  }
  // 底排两侧披帛相互错开，分别沿白色间隙取景，保留尾尖和脚掌。
  if (file === 'jiuweihu' && row === 2 && col > 0) {
    border = [[806,731],[806,946],[810,964],[810,1022],[800,1080],[798,1254]];
    if (col === 1) width = 812 - x;
    else { x = 794; width = 1254 - x; }
  }
  return {url:source(file), w:1254,x,y:ys[row],width,height:ys[row+1]-ys[row],border,keepLeft:col === (file === 'kuiniu' ? 0 : 1)};
}

// 游戏编译和审核页共用同一份原图选择与画格边界。
if (typeof module !== 'undefined') module.exports = atlasCell;
