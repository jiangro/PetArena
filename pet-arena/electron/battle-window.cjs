/** 面板与对战共用设备独立像素，Windows 高 DPI 下无需再乘屏幕缩放率。 */
const normal = { width: 900, height: 620 };
const panel = { width: 840, height: 620 };
const minimum = { width: 320, height: 220 };
// 按各自默认大小等比缩放，最小档统一设为 320×220。
const steps = [1/2, 2/3, 5/6, 1, 1.25, 1.5];

/** 以指定中心定位，屏幕边缘或切换显示器时优先保证标题栏和操作区在工作区内。 */
function fit(size, area, cx, cy) {
  const width = Math.max(minimum.width, Math.min(size.width, area.width));
  const height = Math.max(minimum.height, Math.min(size.height, area.height));
  const x = Math.max(area.x, Math.min(Math.round(cx-width/2), area.x+area.width-width));
  const y = Math.max(area.y, Math.min(Math.round(cy-height/2), area.y+area.height-height));
  return { x, y, width, height };
}

/** 从任意手拖尺寸切换到相邻档。按宽高同时比较，避免点缩小时反而拉长另一边。 */
function change(win, area, direction, base=normal) {
  const old = win.getBounds();
  const sizes = [minimum,...steps.map(scale=>({
    width:Math.round(base.width*scale),height:Math.round(base.height*scale)
  }))].filter(size=>size.width<=area.width && size.height<=area.height);
  let target = base;
  if (direction === 'smaller') {
    target = sizes.reverse().find(s=>s.width<=old.width && s.height<=old.height &&
      (s.width<old.width || s.height<old.height)) ?? minimum;
  } else if (direction === 'larger') {
    target = sizes.find(s=>s.width>=old.width && s.height>=old.height &&
      (s.width>old.width || s.height>old.height));
    if (!target) return false;
  } else if (direction !== 'reset') return false;
  const next = fit(target,area,old.x+old.width/2,old.y+old.height/2);
  if (next.width===old.width && next.height===old.height) return false;
  win.setBounds(next);
  return true;
}

module.exports = { normal, panel, minimum, fit, change };
