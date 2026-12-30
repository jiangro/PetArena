"""36 张阶段立绘抠图压缩 + 生成「阶段形象与灵动效果」预览页。

用法：python tools/prepare_avatars.py
输入：assets/avatars/<id>.png(幼年) 与 <id>-<stage>.png(其余 5 阶段)
输出：public/avatars/<id>-<stage>.webp、../../previews/stage-lively-preview.html
"""
import base64
import os
from io import BytesIO
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'assets', 'avatars')
OUT = os.path.join(ROOT, 'public', 'avatars')
PREVIEW = os.path.join(os.path.dirname(ROOT), 'previews', 'stage-lively-preview.html')
MAX_KB, SIZE = 120, 256
SENTINEL = (255, 0, 255)

IDS = ['mecha-fire', 'mecha-grass', 'mecha-water', 'fluffy-fire', 'fluffy-grass', 'fluffy-water']
STAGES = ['lv1', 'lv5', 'lv10f', 'lv10d', 'lv15', 'lv20']
NAMES = {
    'mecha-fire': '炽核 · 火', 'mecha-grass': '苔垣 · 草', 'mecha-water': '潮鳍 · 水',
    'fluffy-fire': '烬尾 · 火', 'fluffy-grass': '芽耳 · 草', 'fluffy-water': '泡鳍 · 水'
}
STAGE_NAMES = {
    'lv1': 'Lv.1–4 幼年', 'lv5': 'Lv.5–9 成长', 'lv10f': 'Lv.10 烈焰型',
    'lv10d': 'Lv.10 铁壁型', 'lv15': 'Lv.15 强化', 'lv20': 'Lv.20 完全体'
}
STAGE_DESC = {
    'lv1': '头大身小、圆润、部件少', 'lv5': '站姿拉长、头身比缩小、初层分件',
    'lv10f': '低伏攻击姿态、外扩锋利刃、实体头冠、多处元素核心',
    'lv10d': '宽立防御姿态、巨型层叠盾壳、元素内嵌刻纹与结晶',
    'lv15': '迈步不对称姿态、双分支特征融合、元素从缝隙外溢',
    'lv20': '最高舒展站姿、实体元素冠、双尾上扬、元素密度最高'
}


def raw_path(tid: str, stage: str) -> str:
    # 10 级往后的四个阶段优先使用升级版立绘（元素更多、剪影差异更明显）
    upgraded = os.path.join(RAW, 'upgrade', f'{tid}-{stage}-v2.png')
    if os.path.exists(upgraded):
        return upgraded
    return os.path.join(RAW, tid + ('.png' if stage == 'lv1' else '-' + stage + '.png'))


def cutout(path: str) -> Image.Image:
    src = Image.open(path).convert('RGB')
    marked = src.copy()
    w, h = marked.size
    for xy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        ImageDraw.floodfill(marked, xy, SENTINEL, thresh=22)
    diff = ImageChops.difference(marked, Image.new('RGB', marked.size, SENTINEL)).convert('L')
    mask = diff.point(lambda v: 0 if v < 8 else 255).filter(ImageFilter.GaussianBlur(0.7))
    rgba = src.convert('RGBA')
    rgba.putalpha(mask)
    bbox = mask.point(lambda v: 255 if v > 12 else 0).getbbox()
    if not bbox:
        raise RuntimeError('抠图后没有前景：' + path)
    return rgba.crop(bbox)


def fit(img: Image.Image) -> Image.Image:
    img.thumbnail((SIZE - 16, SIZE - 16), Image.LANCZOS)
    canvas = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    canvas.paste(img, ((SIZE - img.width) // 2, (SIZE - img.height) // 2), img)
    return canvas


def encode(img: Image.Image) -> bytes:
    q = 88
    while q >= 40:
        buf = BytesIO()
        img.save(buf, 'WEBP', quality=q, method=6)
        data = buf.getvalue()
        if len(data) <= MAX_KB * 1024:
            return data
        q -= 8
    raise RuntimeError('压缩后仍超过 120KB')


def b64(data: bytes) -> str:
    return 'data:image/webp;base64,' + base64.b64encode(data).decode()


HTML = r'''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><title>桌宠擂台 · 阶段形象与灵动效果 v0.3</title>
<style>
:root{--bg:#f6f4f0;--card:#fff;--ink:#2c2a28;--sub:#8a857e;--line:#e5e0d8;--orange:#f08a3c;--soft:#fff1e4;--green:#5fa96a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:"Microsoft YaHei UI","PingFang SC",system-ui,sans-serif;font-size:13px;line-height:1.6}
header{padding:20px 26px 14px;background:var(--card);border-bottom:1px solid var(--line)}
h1{font-size:17px;font-weight:500;margin:0 0 4px}h1 span{font-size:11px;color:var(--orange);background:var(--soft);border-radius:6px;padding:2px 8px;vertical-align:2px}
header p{margin:0;color:var(--sub);font-size:12px}
.wrap{padding:16px 26px 30px}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.tabs button{border:1px solid var(--line);background:var(--card);border-radius:8px;padding:7px 12px;cursor:pointer;font-size:12px}
.tabs button:hover,.tabs button.on{background:var(--orange);border-color:var(--orange);color:#fff}
.grid{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
.stage{border:1px solid var(--line);background:var(--card);border-radius:12px;padding:8px;cursor:pointer;text-align:left}
.stage:hover,.stage.on{border-color:var(--orange);background:var(--soft)}
.pic{height:150px;border-radius:8px;background:linear-gradient(145deg,#eceff1,#dfe5e8);display:flex;align-items:center;justify-content:center;overflow:hidden}
.pic img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 5px 8px rgba(0,0,0,.18))}
.nm{font-size:11px;font-weight:500;margin-top:7px;line-height:1.35}.nt{font-size:10px;color:var(--sub);line-height:1.4}
.lower{display:flex;gap:16px;margin-top:18px;align-items:flex-start}
.demo{width:340px;flex:none;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}
h2{font-size:14px;font-weight:500;margin:0 0 10px}
.arena{height:300px;border-radius:8px;background:linear-gradient(#fdfcfb,#e8edf0);position:relative;overflow:hidden}
#rig{position:absolute;left:50%;bottom:24px;width:230px;height:230px;margin-left:-115px;transform-origin:50% 90%;animation:breathe 2.4s ease-in-out infinite}
@keyframes breathe{0%,100%{transform:scaleY(.975)}50%{transform:scaleY(1.025)}}
.lay{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 6px 9px rgba(0,0,0,.18))}
.lay-body{clip-path:inset(52% 0 0 0)}
.lay-head{clip-path:inset(0 0 48% 0);transform-origin:50% 82%;transform:translateY(var(--hty,0px)) rotate(var(--hrot,0deg))}
.ov{position:absolute;inset:0;pointer-events:none}
.lid{position:absolute;width:8%;height:4.5%;border-radius:50%;background:#3a2f28;opacity:0}
#lidL{left:36%;top:31%}#lidR{left:57%;top:31%}
@keyframes blink{0%,92%,100%{opacity:0;transform:scaleY(.1)}95%{opacity:.82;transform:scaleY(1)}}
.core{position:absolute;left:41%;top:54%;width:18%;height:18%;border-radius:50%;animation:core 2.4s ease-in-out infinite}
@keyframes core{0%,100%{opacity:.25;transform:scale(.85)}50%{opacity:.75;transform:scale(1.12)}}
.pt{position:absolute;width:5px;height:5px;border-radius:50%;animation:pt 2.6s linear forwards}
@keyframes pt{from{opacity:.9;transform:translate(0,0)}to{opacity:0;transform:translate(var(--dx),-70px)}}
.shadow{position:absolute;left:27%;bottom:3%;width:46%;height:5%;border-radius:50%;background:rgba(0,0,0,.17);filter:blur(5px)}
.btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.btns button{border:1px solid var(--line);background:#fff;border-radius:7px;padding:5px 9px;font-size:11px;cursor:pointer;color:var(--sub)}
.btns button:hover{background:var(--orange);border-color:var(--orange);color:#fff}
.info{flex:1;min-width:0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin-bottom:12px}
.card h3{font-size:13px;font-weight:500;margin:0 0 8px}
.card ul{margin:0;padding-left:18px;color:var(--sub);font-size:12px;line-height:1.9}
.note{background:var(--soft);border-radius:12px;padding:12px 16px;color:#8a6240;font-size:12px}
</style></head><body>
<header><h1>桌宠擂台 · 阶段形象与灵动效果 <span>v0.3 待确认</span></h1>
<p>6 内置形象 × 6 阶段 = 36 张实体立绘，每个阶段的体型、姿态、部件都不同，不是叠加光环。点阶段卡可在左侧演示台叠加灵动效果。</p></header>
<div class="wrap">
<div class="tabs" id="tabs"></div>
<h2 id="gridTitle">阶段形象</h2>
<div class="grid" id="grid"></div>
<div class="lower">
<div class="demo"><h2>灵动效果演示</h2>
<div class="arena" id="arena"><div id="rig"><img class="lay lay-body" id="body"><img class="lay lay-head" id="head"><div class="ov"><div class="lid" id="lidL"></div><div class="lid" id="lidR"></div><div class="core" id="core"></div><div class="shadow"></div></div></div></div>
<div class="btns" id="btns"></div></div>
<div class="info">
<div class="card"><h3>灵动系统（不是静态贴图）</h3><ul>
<li>头身分层：头部独立歪头、张望、跟随鼠标，身体保持接地</li>
<li>呼吸：整体纵向起伏 2.4 秒循环，与核心脉动同频</li>
<li>眨眼：随机 2–6 秒一次眼睑开合；目光高光随鼠标偏移</li>
<li>能量核心：胸口辉光脉动，机甲系明显、萌宠系柔和</li>
<li>元素粒子：火=余烬上升、草=叶片飘落、水=气泡上浮，持续生成</li>
<li>状态机：待机 / 漫步 / 伸懒腰 / 打哈欠 / 睡觉 / 进食 / 开心 / 受击 / 警觉，随机切换并平滑过渡</li>
<li>接地阴影随动作缩放；走路带尾巴式惯性晃动</li>
</ul></div>
<div class="card"><h3>阶段划分</h3><ul id="stageList"></ul></div>
<div class="note">待确认：① 六个阶段的形体差异是否够明显；② 灵动效果是否"活"得自然、不抽搐；③ 机甲与萌宠两套的粒子/核心表现是否都合适；④ 是否需要更多 idle 微动作。</div>
</div></div></div>
<script>
__DATA__
const TABS=__TABS__, SN=__SN__, SD=__SD__, SN2=__SN2__;
let cur='mecha-fire',stage='lv1';
const tabs=document.getElementById('tabs'),grid=document.getElementById('grid');
TABS.forEach(t=>{const b=document.createElement('button');b.textContent=t.name;b.dataset.id=t.id;b.onclick=()=>{cur=t.id;draw()};tabs.appendChild(b)});
const ELEM={'mecha-fire':'#ff8a3c','mecha-grass':'#7cc98a','mecha-water':'#6fc4ea','fluffy-fire':'#ff9a45','fluffy-grass':'#8ccf9b','fluffy-water':'#8ed6f2'};
function particle(){
  const a=document.getElementById('arena'),d=document.createElement('div');d.className='pt';
  d.style.cssText='left:'+(30+Math.random()*40)+'%;top:'+(55+Math.random()*20)+'%;background:'+ELEM[cur]+';--dx:'+(Math.random()*40-20)+'px';
  a.appendChild(d);setTimeout(()=>d.remove(),2700);
}
setInterval(particle,420);
function setImg(){const s=STAGE[cur][stage];document.getElementById('body').src=s;document.getElementById('head').src=s;
  document.getElementById('core').style.background='radial-gradient(circle,'+ELEM[cur]+' 0%,transparent 70%)';}
function draw(){
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.id===cur));
  document.getElementById('gridTitle').textContent=SN[cur]+' · 六个阶段（点卡片切换演示形象）';
  grid.innerHTML='';
  Object.keys(SN2).forEach(k=>{const b=document.createElement('button');b.className='stage'+(k===stage?' on':'');
    b.innerHTML='<div class="pic"><img src="'+STAGE[cur][k]+'"></div><div class="nm">'+SN2[k]+'</div><div class="nt">'+SD[k]+'</div>';
    b.onclick=()=>{stage=k;draw()};grid.appendChild(b)});
  document.getElementById('stageList').innerHTML=Object.keys(SN2).map(k=>'<li><b>'+SN2[k]+'</b>：'+SD[k]+'</li>').join('');
  setImg();
}
const ACT={'待机':'idle','漫步':'walk','伸懒腰':'stretch','打哈欠':'yawn','睡觉':'sleep','进食':'eat','开心':'happy','受击':'hit','警觉':'alert'};
const btns=document.getElementById('btns');
Object.keys(ACT).forEach(n=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>play(ACT[n]);btns.appendChild(b)});
function play(a){
  const r=document.getElementById('rig');r.style.animation='none';void r.offsetWidth;
  const map={idle:'breathe 2.4s ease-in-out infinite',walk:'walk 1.6s ease-in-out 1',stretch:'stretch 1.4s ease-out 1',yawn:'yawn 1.5s ease-out 1',sleep:'sleep 2s ease-in-out 1',eat:'eat 1.2s ease-in-out 1',happy:'jump .8s ease-out 1',hit:'hit .5s ease-out 1',alert:'alert 1s ease-out 1'};
  r.style.animation=map[a]||map.idle;
  for(let i=0;i<6;i++)setTimeout(particle,i*90);
}
const EXTRA='@keyframes walk{0%,100%{transform:translateX(0) scaleY(1)}25%{transform:translateX(20px) scaleY(.98)}50%{transform:translateX(40px) scaleY(1)}75%{transform:translateX(60px) scaleY(.98)}}'
+'@keyframes stretch{0%,100%{transform:scale(1,1)}40%{transform:scale(.9,1.14) translateY(-6px)}70%{transform:scale(1.06,.94)}}'
+'@keyframes yawn{0%,100%{transform:rotate(0)}40%{transform:rotate(-5deg) scale(.95,1.06)}}'
+'@keyframes sleep{0%,100%{transform:rotate(0) scaleY(1)}50%{transform:rotate(-7deg) scaleY(.86)}}'
+'@keyframes eat{0%,100%{transform:scale(1)}20%{transform:scale(1.08,.93)}45%{transform:scale(.95,1.05)}70%{transform:scale(1.06,.95)}}'
+'@keyframes jump{0%{transform:translateY(0) scale(1,1)}45%{transform:translateY(-52px) scale(.93,1.1)}70%{transform:translateY(0) scale(1.1,.9)}100%{transform:translateY(0) scale(1,1)}}'
+'@keyframes hit{0%,100%{transform:translateX(0)}25%{transform:translateX(-13px) rotate(-5deg)}55%{transform:translateX(11px) rotate(4deg)}}'
+'@keyframes alert{0%,100%{transform:scale(1)}35%{transform:scale(1.07,.94) rotate(3deg)}}';
const st=document.createElement('style');st.textContent=EXTRA;document.head.appendChild(st);
let mx=0,my=0;
document.getElementById('arena').addEventListener('mousemove',e=>{const r=e.currentTarget.getBoundingClientRect();mx=(e.clientX-r.left)/r.width-.5;my=(e.clientY-r.top)/r.height-.5;});
setInterval(()=>{const h=document.getElementById('head');h.style.setProperty('--hrot',(mx*7).toFixed(2)+'deg');h.style.setProperty('--hty',(my*4).toFixed(2)+'px');},60);
setInterval(()=>{const a=document.getElementById('lidL'),b=document.getElementById('lidR');
  a.style.animation=b.style.animation='blink .22s ease-in-out 1';setTimeout(()=>{a.style.animation=b.style.animation=''},260);},2600+Math.random()*3000);
draw();
</script></body></html>'''


def main():
    os.makedirs(OUT, exist_ok=True)
    stage = {}
    for tid in IDS:
        stage[tid] = {}
        for s in STAGES:
            img = fit(cutout(raw_path(tid, s)))
            data = encode(img)
            with open(os.path.join(OUT, f'{tid}-{s}.webp'), 'wb') as f:
                f.write(data)
            if s == 'lv1':
                with open(os.path.join(OUT, tid + '.webp'), 'wb') as f:
                    f.write(data)
            stage[tid][s] = b64(data)
        print(f'{tid:14s} 6 stages OK, last {len(data)/1024:.1f} KB')

    import json
    tabs = json.dumps([{'id': t, 'name': NAMES[t]} for t in IDS], ensure_ascii=False)
    sn2 = json.dumps(STAGE_NAMES, ensure_ascii=False)
    sd = json.dumps(STAGE_DESC, ensure_ascii=False)
    html = (HTML.replace('__DATA__', 'const STAGE=' + json.dumps(stage) + ';')
            .replace('__TABS__', tabs).replace('__SN__', json.dumps(NAMES, ensure_ascii=False))
            .replace('__SN2__', sn2).replace('__SD__', sd))
    with open(PREVIEW, 'w', encoding='utf-8') as f:
        f.write(html)
    print('preview ->', PREVIEW, os.path.getsize(PREVIEW) // 1024, 'KB')


if __name__ == '__main__':
    main()
