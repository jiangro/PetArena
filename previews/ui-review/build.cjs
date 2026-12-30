/** 将游戏公开目录里的素材和纯规则模块导出为独立审核稿。不启动 Electron，不访问存档。 */
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname,'../../pet-arena');
const esbuild = require(path.join(root,'node_modules/esbuild'));
const bundle = esbuild.buildSync({
  stdin:{resolveDir:path.join(root,'src/core'),loader:'ts',contents:`
    import {AVATAR_TEMPLATES} from './forms';
    import {stats,createDefaultSave} from './pet';
    import {pets,available,recommend,label,strong} from './catalog';
    import {traits} from './strategy';
    import {machines,gates} from './mecha';
    import {chromas} from './chroma';
    import {legends} from './pacts';
    import {realms} from './expedition';
    import {gear} from './bag';
    import {FOODS} from './foods';
    // 全部使用 50 级、铁壁分支、零倾向作为面板示例。
    const list=pets.map(p=>({...p,key:AVATAR_TEMPLATES[p.id].id,element:label[p.kind],
      talent:traits[p.id],base:stats({...createDefaultSave().pet,level:50,branch:'armor',element:p.kind}),
      moves:available(p.id,50),selected:recommend(p.id,50),machine:machines[p.id-6],
      rare:chromas.find(c=>c.id===p.id),legend:legends.find(c=>c.id===p.id)}));
    export default {list,label,strong,realms,gates,gear,foods:FOODS};
  `},bundle:true,platform:'node',format:'cjs',write:false
});
const mod={exports:{}};
new Function('module',bundle.outputFiles[0].text)(mod);
const data=mod.exports.default;
const files=new Set(['yinglong.png',...['astral-nexus','verdant-grove','ember-forge'].map(k=>'scenes/'+k+'.webp')]);
for(const pet of data.list){
  for(const prefix of ['',...(pet.rare?['chroma/']:[]),...(pet.machine?['armor/']:[])])
    files.add('avatars/'+prefix+pet.key+'-lv50.webp');
  for(const m of pet.moves)files.add(m.icon);
}
for(const f of data.foods)files.add('foods/'+f.id+'.webp');
for(const id of ['chest','crystal','reverseScale','first','summit','buddy',...data.gear.map(g=>g.id)])files.add('items/'+id+'.webp');
for(const id of ['part0','part1','part2','pact','seal-royal','seal-trial'])files.add('items/'+id+'.svg');
// 内嵌原始资源，双击一个 HTML 即可审阅，离线也不依赖本机目录结构。
const images={};
for(const file of files){
  const ext=path.extname(file).slice(1);
  images[file]='data:image/'+(ext==='svg'?'svg+xml':ext)+';base64,'+fs.readFileSync(path.join(root,'public',file)).toString('base64');
}
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';img-src data:">
<title>桌宠擂台 · 青岚｜界面审核稿</title><style>${read('theme.css')}
${read('adventure.css')}</style></head>
<body><div id="stage"><main id="game" aria-label="桌宠擂台界面预览"></main></div>
<div id="review"><strong>青岚</strong><span>界面预览</span><button data-a="default">标准窗口</button><button data-a="mini">最小窗口</button><button data-a="fight">查看对战</button><button data-a="rush" hidden>最后 10 秒</button><button data-a="rival" hidden>模拟对方出招</button><button data-a="reset">重置预览</button></div>
<script>const data=${JSON.stringify(data)}, images=${JSON.stringify(images)};
${read('landscape.js')}
${read('ui.js')}
${read('pages.js')}
${read('clock.js')}
${read('events.js')}</script></body></html>`;
fs.writeFileSync(path.join(__dirname,'index.html'),html);
console.log(files.size,'份项目素材已打包');
