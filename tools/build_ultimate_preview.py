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
OUT = os.path.join(ROOT, 'previews', 'ultimate-skills.html')

css = open(CSS, encoding='utf-8').read()
fx_css = css[css.index('/* ===== 技能特效 v3'):]
stage_css = css[css.index('#battleLayer{'):css.index('.bhud{')]
fx_js = open(JS, encoding='utf-8').read()

TPL = r'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>v2.0 四个专属大招特效 · 逐项确认</title>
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
  <h1>v2.0 四个专属大招 <span class="badge">4 招 · 各自独立的电影感三段式</span></h1>
  <p>终焉·炎 / 终焉·芽 / 终焉·潮 / 星陨，每招有专属的领域、出招与爆发语言；其余 10 个新技能复用属性族并带强度倍率。内嵌游戏内同一份 fx.ts 与特效 CSS，看到的就是实战效果。造型图见 evolution-forms.html。</p>
</header>
<div class="layout">
  <aside>
    <h3>点击技能播放</h3>
    <div id="skills"></div>
    <div class="ctl">
      <button class="act pri" id="playBtn">播放选中</button>
      <button class="act" id="autoBtn">自动轮播</button>
      <button class="act" id="allBtn">连播 4 个</button>
    </div>
    <div class="spd">轮播间隔 <input type="range" id="spd" min="900" max="2800" step="100" value="1600"><span id="spdV">1.6s</span></div>
    <p class="note">左为攻方、右为受方。技能名横幅颜色对应属性：普通=米色、火=橙、草=绿、水=蓝。</p>
  </aside>
  <main>
    <div class="viewport">
      <div class="vhead"><span id="vTitle">战斗舞台 · 选择一个大招</span><span id="vMeta"></span></div>
      <div class="barena" id="bArena">
        <div class="bground l"></div><div class="bground r"></div>
        <img id="bSprite0" class="bsprite l" draggable="false" alt="攻方" src="__SPRITE0__">
        <img id="bSprite1" class="bsprite r" draggable="false" alt="受方" src="__SPRITE1__">
        <div class="fxlayer" id="fxLayer"></div>
      </div>
    </div>
    <div class="info" id="info"><h2>v2.0 四个专属大招</h2><div class="hint">点击左侧任一技能查看专属动画</div></div>
  </main>
</div>
<section class="confirm">
  <h3>逐项确认（勾选 = 这个大招够炫、和技能名对得上、四招之间差异明显）</h3>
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
  { k:'finalFlame', name:'终焉·炎', el:'火',   power:160, acc:75, unlock:'Lv.45',
    diff:'熔岩领域从地面铺开 → 16 点余烬上升 → 五道火柱喷发 + 终焉日轮旋转 + 顿帧 → 双层火环、34 点爆发粒子与 22 点飞散火星。专属 CSS：inferno-field / flame-pillar / sunwheel' },
  { k:'finalBloom', name:'终焉·芽', el:'草',   power:160, acc:75, unlock:'Lv.45',
    diff:'7 条藤蔓破地缠绕 → 巨型花冠绽放 + 生命光柱 → 30 片旋转花瓣风暴、绿色星芒与 28 点爆发粒子。专属 CSS：vine-grow / bloom-crown / light-pillar / petal' },
  { k:'finalTide',  name:'终焉·潮', el:'水',   power:160, acc:75, unlock:'Lv.45',
    diff:'深蓝水幕自上而下降临 → 三层巨涡吞没 + 冰蓝浪环 → 双环收束、地面涟漪、30 滴碎浪与 30 点爆发粒子。专属 CSS：tide-curtain / maelstrom / wave-crown' },
  { k:'meteor',     name:'星陨',     el:'普通', power:135, acc:85, unlock:'Lv.40',
    diff:'夜空星轨 + 12 点星尘闪烁 → 陨星带 330px 拖尾坠落 → 命中顿帧、陨坑冲击、18 道放射线、26 片星屑与 260px 冲击波。专属 CSS：star-trail / star-dust / meteor-core / meteor-tail / crater' }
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
  const delay={finalFlame:1050,finalBloom:1050,finalTide:1050,meteor:980}[d.k]||1050;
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
  const txt='v2.0 四个大招特效确认：\n'+lines.join('\n');
  navigator.clipboard.writeText(txt).then(()=>{$('copied').textContent='已复制';setTimeout(()=>$('copied').textContent='',2000);})
    .catch(()=>{const t=document.createElement('textarea');t.value=txt;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();$('copied').textContent='已复制';});
};
select(0);
firstPlay = setTimeout(()=>play(0),400);
</script>
</body></html>
'''

def sprite(rel):
    import base64
    p = os.path.join(ROOT, 'pet-arena', 'public', 'avatars', rel)
    return 'data:image/webp;base64,' + base64.b64encode(open(p, 'rb').read()).decode()

html = (TPL.replace('__STAGE_CSS__', stage_css)
           .replace('__FX_CSS__', fx_css)
           .replace('__FX_JS__', fx_js)
           .replace('__SPRITE0__', sprite('mecha-fire-lv50.webp'))
           .replace('__SPRITE1__', sprite('fluffy-grass-lv50.webp')))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(html)
print('wrote', OUT, len(html), 'chars')
