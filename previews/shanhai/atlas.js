/** 形态、动作、技能原画的取样范围。浏览器预览与游戏资源编译共用。 */
function atlasCell(file, i) {
  let w = 1254, x, y, width, height;
  let border = null;
  if (file === 'skills') {
    w = 1536;
    x = (i % 6) * 256 + 10;
    y = [10,263,519,774][Math.floor(i / 6)];
    width = height = 235;
  } else if (file.endsWith('-actions')) {
    w = 1448;
    x = (i % 4) * 362;
    y = [0,350,704][Math.floor(i / 4)];
    width = 362;
    height = [350,354,382][Math.floor(i / 4)];
  } else {
    const row = Math.floor(i / 3), col = i % 3;
    const xs = {
      yinglong:[[0,414,820,1254],[0,425,830,1254],[0,407,822,1254]],
      zhuyan:[[0,408,816,1254],[0,413,825,1254],[0,394,821,1254]],
      lushu:[[0,422,819,1254],[0,429,835,1254],[0,405,820,1254]]
    }[file][row];
    const ys = { yinglong:[0,380,773,1254], zhuyan:[0,372,756,1254], lushu:[0,358,744,1254] }[file];
    x = xs[col]; y = ys[row];
    width = xs[col + 1] - x; height = ys[row + 1] - y;
    // 最后一排两张立绘的飘带在横向上交错，用留白间的折线分隔，保留完整翼尖和尾焰。
    if (row === 2 && col > 0 && file !== 'lushu') {
      border = file === 'yinglong'
        ? [[825,773],[825,962],[809,990],[809,1078],[815,1095],[815,1162],[808,1180],[808,1254]]
        : [[819,756],[819,1010],[813,1100],[813,1135],[801,1143],[801,1168],[810,1171],[810,1254]];
      if (col === 1) width = 830 - x;
      else { x = 795; width = w - x; }
    }
  }
  return { w, x, y, width, height, border };
}

// Node 工具复用相同布局，静态审核页直接调用全局函数。
if (typeof module !== 'undefined') module.exports = atlasCell;

