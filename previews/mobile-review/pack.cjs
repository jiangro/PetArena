/** 只读取公开素材和静态图鉴，生成可复制给手机的单文件设计稿。 */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../pet-arena');
const build=require(path.join(root,'node_modules/esbuild')).buildSync;
const js=build({stdin:{resolveDir:path.join(root,'src/core'),loader:'ts',contents:`
  import {pets,label,moves,recommend} from './catalog';
  import {traits} from './strategy';
  import {AVATAR_TEMPLATES} from './forms';
  import {stats,createDefaultSave} from './pet';
  import {FOODS} from './foods';
  import {realms} from './expedition';
  import {machines,boost} from './mecha';
  import {chromas} from './chroma';
  // 六个模板均用零倾向铁壁分支，示例配招不回写游戏。
  const list=pets.slice(6,12).map(p=>{
    const base=stats({...createDefaultSave().pet,level:50,branch:'armor',element:p.kind});
    const ids=p.id===6?['surge','bubble','tidal','finalTide']:recommend(p.id,50);
    return {name:p.name,type:label[p.kind],key:AVATAR_TEMPLATES[p.id].id,trait:traits[p.id],
      forms:[p.name,chromas.find(c=>c.id===p.id).name,machines[p.id-6][0]],
      stats:[base,boost(base,1),boost(base,3)],moves:ids.map(id=>moves.find(m=>m.id===id))};
  });
  export default {list,foods:FOODS,realms};
`},bundle:true,platform:'node',format:'cjs',write:false});
const mod={exports:{}};
new Function('module',js.outputFiles[0].text)(mod);
const data=mod.exports.default,images={};
/** 按文件名去重，封面和详情共用一张立绘，不依赖网络。 */
function embed(key,file){
  const mime={webp:'webp',jpg:'jpeg',png:'png',svg:'svg+xml'}[file.split('.').pop()];
  images[key]='data:image/'+mime+';base64,'+fs.readFileSync(path.join(root,'public',file)).toString('base64');
}
for(const p of data.list){
  ['','chroma/','armor/'].forEach((dir,i)=>embed(p.key+i,'avatars/'+dir+p.key+'-lv50.webp'));
  for(const m of p.moves)embed(m.id,m.icon);
}
for(const key of ['zhulong','baize'])embed(key+'0','avatars/'+key+'-lv50.webp');
for(const f of data.foods)embed(f.id,'foods/'+f.id+'.webp');
for(const k of ['chest','crystal','reverseScale','part0','part1','part2','antler','jade','plate','summit','buddy'])
  embed(k,'items/'+k+(k.startsWith('part')?'.svg':'.webp'));
for(const s of ['astral-nexus','verdant-grove','ember-forge'])embed(s,'scenes/'+s+'.webp');
embed('land','scenes/qinglan.jpg');
embed('crest','yinglong.png');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#103838">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>桌宠擂台 · 手机交互预览</title><style>${read('style.css')}</style>
<body><aside id="guide"></aside><main id="phone"><div id="screen"></div><div id="overlay"></div><div role="status" id="toast"></div></main>
<script>const {list,foods,realms,images}=${JSON.stringify({...data,images})};${read('view.js')}</script></body></html>`;
fs.writeFileSync(path.join(__dirname,'index.html'),html);
