/** 只打包当前页面引用的脚本和样式，避免历史明文存档逻辑或修改器随包分发。 */
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

module.exports = async function prepare({ packager }) {
  const root = packager.projectDir;
  const dir = path.join(root, '.tmp', 'runtime');
  const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  // 只在正式构建中限制脚本与网络来源，开发环境仍可使用 Vite。
  const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-src 'none'";
  const tag = '<meta http-equiv="Content-Security-Policy" content="'+policy+'">';
  if (!html.includes(tag)) fs.writeFileSync(path.join(root,'dist/index.html'),html.replace('<head>', '<head>'+tag));
  const assets = [...html.matchAll(/\.\/assets\/([\w.-]+\.(?:js|css))"/g)].map(match => match[1]);
  if (!assets.some(file => file.endsWith('.js'))) throw new Error('缺少当前构建的页面入口');
  // 明确限定打包清单，不遍历私有授权文件目录。
  const filter = packager.config.files.find(item => item.from === 'dist').filter;
  filter.push(...assets.map(file => 'assets/' + file));
  await esbuild.build({
    entryPoints: ['main', 'preload'].map(name => path.join(root, 'electron', name + '.cjs')),
    outdir: dir, outExtension: { '.js': '.cjs' }, platform: 'node', target: 'node20',
    bundle: true, minify: true, sourcemap: false, external: ['electron']
  });
};
