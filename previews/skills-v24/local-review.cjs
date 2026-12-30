/** 截图检查统一使用内存拦截的同源页面，避免 file 地址下浏览器禁止读取带本地图片的画布。 */
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
module.exports=async function openReview(page) {
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(url.host!=='review.test'||!file.startsWith(root+path.sep)||
      !/\.(html|css|js|webp|png)$/i.test(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto('http://review.test/previews/skills-v24/index.html');
};
