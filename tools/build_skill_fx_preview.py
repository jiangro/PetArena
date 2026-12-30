# -*- coding: utf-8 -*-
"""生成 previews/skill-fx-v3.html：内嵌游戏内同一份 fx.ts（esbuild IIFE）与特效 CSS，
保证预览与实战特效完全一致。改完特效后重新跑一次即可。

用法：在 D:\\PetArena 下执行
  npx esbuild pet-arena/src/renderer/fx.ts --bundle --format=iife --global-name=FxLib --outfile=.tmp/fx-preview.js
  python tools/build_skill_fx_preview.py
"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = os.path.join(ROOT, 'pet-arena', 'src', 'style.css')
JS = os.path.join(ROOT, '.tmp', 'fx-preview.js')
OUT = os.path.join(ROOT, 'previews', 'skill-fx-v3.html')

css = open(CSS, encoding='utf-8').read()
fx_css = css[css.index('/* ===== 技能特效 v3'):]
stage_css = css[css.index('#battleLayer{'):css.index('.bhud{')]
fx_js = open(JS, encoding='utf-8').read()

TPL = r'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>技能特效 v3 · 逐项确认</title>
<style>
:root{--ink:#33302d;--sub:#8a8279;--line:#e7e1d8;--soft:#f5f1ea;--orange:#f08a3c;--orange-soft:#fff1e3;--green:#5fa96a;--red:#e0564f}
*{box-sizing:border-box}
body{margin:0;background:#faf7f2;color:var(--ink);font:14px/1.6 "Microsoft YaHei","PingFang SC",sans-serif}
header{padding:18px 26px 14px;border-bottom:1px solid var(--line);background:#fff}
header h1{margin:0 0 4px;font-size:20px}
header p{margin:0;color:var(--sub);font-size:12px}
.badge{display:inline-block;background:var(--orange-soft);color:var(--orange);border:1px solid var(--orange);
  border-radius:20px;padding:1px 9px;font-size:11px;margin-left:8px;vertical-align:2px}
.layout{display:flex;gap:18px;padding:18px 26px;align-items:flex-start}
aside{width:290px;flex:none}
main{flex:1;min-width:0}
aside h3,section h3{margin:0 0 10px;font-size:14px}
.sk{display:block;width:100%;text-align:left;border:1px solid var(--line);border-radius:10px;background:#fff;
  padding:9px 11px;margin-bottom:7px;cursor:pointer;transition:.15s;color:var(--ink)}
.sk:hover{border-color:var(--orange)}
.sk.on{border-color:var(--orange);background:var(--orange-soft);box-shadow:0 0 0 2px rgba(240,138,60,.15)}
.sk .n{font-weight:700;font-size:13px}
.sk .m{float:right;color:var(--sub);font-size:11px}
.sk .d{display:block;color:var(--sub);font-size:11px;margin-top:2px}
.ctl{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}
button.act{border:1px solid var(--line);border-radius:8px;background:#fff;padding:6px 11px;cursor:pointer;font-size:12px;color:var(--ink)}
button.act:hover{border-color:var(--orange)}
button.act.pri{background:var(--orange);color:#fff;border-color:var(--orange)}
button.act.on{background:var(--orange-soft);border-color:var(--orange);color:var(--orange)}
.spd{font-size:12px;color:var(--sub);display:flex;align-items:center;gap:6px;width:100%;margin-top:4px}
.spd input{flex:1}
__STAGE_CSS__
.viewport{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff;display:flex;flex-direction:column;height:430px}
.vhead{display:flex;justify-content:space-between;padding:8px 14px;border-bottom:1px solid var(--line);font-size:12px;color:var(--sub);flex:none}
.barena{flex:1}
.info{margin-top:12px;border:1px solid var(--line);border-radius:12px;background:#fff;padding:14px 16px;min-height:96px}
.info h2{margin:0 0 6px;font-size:17px}
.info .hint{color:var(--orange);font-size:13px;font-weight:600}
.info .diff{color:var(--sub);font-size:12px;margin-top:6px}
section.confirm{margin:0 26px 30px;border:1px solid var(--line);border-radius:12px;background:#fff;padding:16px 18px}
.checks{display:grid;grid-template-columns:repeat(2,1fr);gap:8px 20px;margin:10px 0 14px}
label.ck{display:flex;gap:8px;align-items:flex-start;font-size:12px;cursor:pointer}
label.ck input{margin-top:3px}
#copied{color:var(--green);font-size:12px;margin-left:10px}
.note{font-size:12px;color:var(--sub);margin-top:10px;line-height:1.8}
__FX_CSS__
</style>
</head>
<body>
<header>
  <h1>技能特效 v3 <span class="badge">8 技能 · 电影感三段式</span></h1>
  <p>蓄力符文 → 专属出招 → 命中顿帧爆发（彩色闪光 / 双层冲击波 / 十字星芒 / 发光粒子 / 余韵辉光），并叠加暗场聚焦与边缘染色。内嵌游戏内同一份 fx.ts 与特效 CSS，看到的就是实战效果。</p>
</header>
<div class="layout">
  <aside>
    <h3>点击技能播放</h3>
    <div id="skills"></div>
    <div class="ctl">
      <button class="act pri" id="playBtn">播放选中</button>
      <button class="act" id="autoBtn">自动轮播</button>
      <button class="act" id="allBtn">连播 8 个</button>
    </div>
    <div class="spd">轮播间隔 <input type="range" id="spd" min="900" max="2800" step="100" value="1600"><span id="spdV">1.6s</span></div>
    <p class="note">左为攻方、右为受方。技能名横幅颜色对应属性：普通=米色、火=橙、草=绿、水=蓝。</p>
  </aside>
  <main>
    <div class="viewport">
      <div class="vhead"><span id="vTitle">战斗舞台 · 选择一个技能</span><span id="vMeta"></span></div>
      <div class="barena" id="bArena">
        <div class="bground l"></div><div class="bground r"></div>
        <img id="bSprite0" class="bsprite l" draggable="false" alt="攻方" src="../pet-arena/public/avatars/mecha-fire-lv1.webp">
        <img id="bSprite1" class="bsprite r" draggable="false" alt="受方" src="../pet-arena/public/avatars/fluffy-grass-lv1.webp">
        <div class="fxlayer" id="fxLayer"></div>
      </div>
    </div>
    <div class="info" id="info"><h2>技能特效 v3</h2><div class="hint">点击左侧任一技能查看专属动画</div></div>
  </main>
</div>
<section class="confirm">
  <h3>逐项确认（勾选 = 这个特效够炫、和技能名对得上、不再单调）</h3>
  <div class="checks" id="checks"></div>
  <button class="act pri" id="copyBtn">复制确认结果</button><span id="copied"></span>
  <p class="note">确认结果会复制到剪贴板，直接发回即可。若某个技能想再改，说明「技能名 + 想要的感觉」。</p>
</section>
<script>
__FX_JS__
</script>
<script>
const $ = id => document.getElementById(id);
const DATA = [
  { k:'tackle', name:'冲撞',   el:'普通', power:40, acc:100, unlock:'Lv.1', diff:'v3 新增：三重残影分身、地面拖痕、十字星芒、双层冲击波与地面涟漪；命中瞬间顿帧' },
  { k:'spark',  name:'火花',   el:'火',   power:40, acc:100, unlock:'Lv.1', diff:'v3 新增：22 颗带发光拖影的火星、落点焦痕、星芒爆闪、放射线与 12 点余烬光尘' },
  { k:'flame',  name:'烈焰突', el:'火',   power:75, acc:85,  unlock:'Lv.5', diff:'v3 新增：地面火痕地毯、双重残影、10 团发光拖尾、三层蘑菇火环爆燃、边缘橙染，最重一档顿帧' },
  { k:'vine',   name:'藤鞭',   el:'草',   power:40, acc:100, unlock:'Lv.1', diff:'v3 新增：藤蔓生长的 7 个发光节点、命中处旋转叶片旋涡、绿色暗场聚焦与边缘染色' },
  { k:'hammer', name:'木槌',   el:'草',   power:70, acc:90,  unlock:'Lv.5', diff:'v3 新增：砸落前的下压暗场、命中星形冲击、三层地面震波、18 片旋转木屑，最强震感' },
  { k:'water',  name:'水弹',   el:'水',   power:40, acc:100, unlock:'Lv.1', diff:'v3 新增：飞行流光尾带、命中水花冠、6 处折射光斑、14 滴水花与蓝色径向闪光' },
  { k:'surge',  name:'激流',   el:'水',   power:70, acc:90,  unlock:'Lv.5', diff:'v3 新增：全屏蓝色渐染、潮头白沫光带、24 点泡沫、目标处旋转漩涡与横浪推进' },
  { k:'claw',   name:'先制爪', el:'普通', power:30, acc:100, unlock:'Lv.10', diff:'v3 新增：起手瞬间定格、三段残影、交叉斩击光、10 片碎裂晶片；仍是总时长最短的一招' }
];
const META = FxLib.SKILL_FX_META;
const fx = new FxLib.FxPlayer($('bArena'), $('fxLayer'), $('bSprite0'), $('bSprite1'));
let cur = 0, auto = null, chain = null, firstPlay = null;

$('skills').innerHTML = DATA.map((d,i)=>
  `<button class="sk${i===0?' on':''}" data-i="${i}"><span class="n" style="color:${META[d.k].color}">${d.name}</span>`+
  `<span class="m">${d.el} · ${d.power}/${d.acc} · ${d.unlock}</span><span class="d">${META[d.k].hint}</span></button>`).join('');
$('checks').innerHTML = DATA.map(d=>
  `<label class="ck"><input type="checkbox" data-k="${d.k}" checked><span><b style="color:${META[d.k].color}">${d.name}</b> · ${META[d.k].hint}</span></label>`).join('');

function select(i){
  cur=i;
  document.querySelectorAll('.sk').forEach((b,j)=>b.classList.toggle('on',j===i));
  const d=DATA[i];
  $('vTitle').textContent=`正在演示：${d.name}`;
  $('vMeta').textContent=`${d.el} · 威力 ${d.power} · 命中 ${d.acc} · ${d.unlock}`;
  $('info').innerHTML=`<h2 style="color:${META[d.k].color}">「${d.name}」</h2>`+
    `<div class="hint">${META[d.k].hint}</div><div class="diff">${d.diff}</div>`;
}
function play(i){
  if(firstPlay){clearTimeout(firstPlay);firstPlay=null;}
  select(i); fx.clear();
  const d=DATA[i];
  fx.play(d.k,0,()=>{},d.name);
  const delay={tackle:700,spark:640,flame:720,vine:640,hammer:620,water:660,surge:680,claw:420}[d.k]||700;
  setTimeout(()=>fx.damage(Math.round(d.power/3.2),1,false,d.el==='火'?1.5:1),delay);
}
$('skills').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;stopAuto();play(+b.dataset.i);};
$('playBtn').onclick=()=>{stopAuto();play(cur);};
function stopAuto(){if(auto){clearInterval(auto);auto=null;$('autoBtn').classList.remove('on');$('autoBtn').textContent='自动轮播';}if(chain){clearTimeout(chain);chain=null;}}
$('autoBtn').onclick=()=>{
  if(auto){stopAuto();return;}
  $('autoBtn').classList.add('on');$('autoBtn').textContent='停止轮播';
  play(cur); auto=setInterval(()=>play((cur+1)%DATA.length),+$('spd').value);
};
$('allBtn').onclick=()=>{stopAuto();let i=0;const step=()=>{if(i>=DATA.length)return;play(i++);chain=setTimeout(step,+$('spd').value);};step();};
$('spd').oninput=e=>{$('spdV').textContent=(e.target.value/1000).toFixed(1)+'s';if(auto){clearInterval(auto);auto=setInterval(()=>play((cur+1)%DATA.length),+$('spd').value);}};
$('copyBtn').onclick=()=>{
  const lines=DATA.map(d=>{const c=document.querySelector(`input[data-k="${d.k}"]`).checked;return `${c?'✅':'❌'} ${d.name}（${d.el}）— ${META[d.k].hint}`;});
  const txt='技能特效 v3 确认：\n'+lines.join('\n');
  navigator.clipboard.writeText(txt).then(()=>{$('copied').textContent='已复制';setTimeout(()=>$('copied').textContent='',2000);})
    .catch(()=>{const t=document.createElement('textarea');t.value=txt;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();$('copied').textContent='已复制';});
};
select(0);
firstPlay = setTimeout(()=>play(0),400);
</script>
</body></html>
'''

html = (TPL.replace('__STAGE_CSS__', stage_css)
           .replace('__FX_CSS__', fx_css)
           .replace('__FX_JS__', fx_js))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(html)
print('wrote', OUT, len(html), 'chars')
