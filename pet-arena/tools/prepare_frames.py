"""动作关键帧抠图压缩 + 生成「序列帧动画 + 升级形态」确认预览页。

用法：python tools/prepare_frames.py
输入：assets/frames/<id>-f-<action>.png、public/avatars/<id>-<stage>.webp
输出：public/avatars/frames/<id>-f-<action>.webp、../../previews/frames-preview.html
"""
import base64
import json
import os
from PIL import Image
from prepare_avatars import cutout, fit, encode, IDS, STAGES, NAMES, STAGE_NAMES, ROOT

FRAMES = os.path.join(ROOT, 'assets', 'frames')
OUT = os.path.join(ROOT, 'public', 'avatars', 'frames')
PREVIEW = os.path.join(os.path.dirname(ROOT), 'previews', 'frames-preview.html')
ACTIONS = ['idle', 'step', 'stretch', 'alert', 'jump']
ACTION_NAMES = {'idle': '待机', 'step': '迈步', 'stretch': '伸懒腰', 'alert': '警觉张望', 'jump': '跳跃'}
STAGE_DESC = {
    'lv1': '头大身小、圆润、部件少', 'lv5': '站姿拉长、初层分件',
    'lv10f': '低伏攻击姿态、外扩焰刃/叶刃、头冠、多处核心',
    'lv10d': '宽立防御姿态、巨型层叠盾壳、元素内嵌刻纹',
    'lv15': '迈步不对称、双分支融合、元素从缝隙外溢',
    'lv20': '最高舒展站姿、实体元素冠、双尾上扬、密度最高'
}


def b64(path):
    with open(path, 'rb') as f:
        return 'data:image/webp;base64,' + base64.b64encode(f.read()).decode()


HTML = r'''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><title>桌宠擂台 · 序列帧动画与升级形态确认</title>
<style>
*{box-sizing:border-box}body{margin:0;font:14px/1.6 -apple-system,"Microsoft YaHei",sans-serif;color:#222;background:#f4f5f7}
.wrap{max-width:1180px;margin:0 auto;padding:24px}
h1{font-size:20px;font-weight:600;margin:0 0 6px}h2{font-size:15px;font-weight:600;margin:26px 0 10px}
.desc{color:#666;font-size:13px;margin:0 0 18px}
.card{background:#fff;border:1px solid #e3e5e9;border-radius:12px;padding:18px;margin-bottom:16px}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.tab{border:1px solid #d8dce2;background:#fff;border-radius:8px;padding:7px 14px;cursor:pointer;font-size:13px}
.tab.on{border-color:#e8703a;background:#fff1e9;color:#b94f1c}
.player{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}
.stage{position:relative;width:300px;height:300px;background:linear-gradient(#fbfcfd,#eef1f5);border:1px solid #e3e5e9;border-radius:12px;overflow:hidden;flex:none}
.stage .ground{position:absolute;left:22%;bottom:16px;width:56%;height:14px;border-radius:50%;background:rgba(0,0,0,.13);filter:blur(6px)}
#sprite{position:absolute;left:22px;top:22px;width:256px;height:256px;object-fit:contain;transition:transform .18s ease-out}
#sprite.breathe{animation:br 2.4s ease-in-out infinite}
@keyframes br{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-3px) scaleY(1.02)}}
.lid{position:absolute;width:22px;height:7px;border-radius:50%;background:#3a2f28;opacity:0;pointer-events:none}
.lid.blink{animation:bk .22s ease-in-out 1}
@keyframes bk{0%,100%{opacity:0;transform:scaleY(.1)}50%{opacity:.8;transform:scaleY(1)}}
.ctrl{min-width:330px;flex:1}
.btnrow{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.fbtn{border:1px solid #d8dce2;background:#fff;border-radius:8px;padding:8px 13px;cursor:pointer;font-size:13px}
.fbtn.on{border-color:#e8703a;background:#fff1e9;color:#b94f1c}
.hint{color:#666;font-size:12px;margin-top:8px}
.playbar{display:flex;align-items:center;gap:10px;margin:12px 0}
.grid{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
.cell{border:1px solid #e3e5e9;border-radius:10px;padding:8px;text-align:center;background:#fff}
.cell.hi{border-color:#e8703a;background:#fff8f4}
.cell img{width:100%;aspect-ratio:1;object-fit:contain;display:block}
.cell b{display:block;font-size:12px;font-weight:600;margin-top:6px}
.cell span{display:block;color:#777;font-size:11px;line-height:1.4;margin-top:3px}
.ck{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px dashed #eee;font-size:13px}
.ck:last-child{border:0}.ck input{width:16px;height:16px}
.copy{margin-top:12px;border:1px solid #d8dce2;background:#fff;border-radius:8px;padding:9px 15px;cursor:pointer;font-size:13px}
.tag{display:inline-block;background:#fff1e9;color:#b94f1c;border-radius:6px;padding:2px 8px;font-size:11px;margin-left:6px}
</style></head><body><div class="wrap">
<h1>序列帧动画 + 10 级往后形态升级 · 确认页</h1>
<p class="desc">左侧播放器是「关键帧序列动画」方案：待机帧复用立绘，另生成迈步 / 伸懒腰 / 警觉 / 跳跃 四张真实姿态帧；眨眼用程序化眼皮叠加，呼吸与位移用 CSS 辅助。下方是升级后的 6 阶段形态，Lv.10 起四张各有不同剪影与元素密度。</p>
<div class="card">
  <div class="tabs" id="tabs"></div>
  <div class="player">
    <div class="stage"><div class="ground"></div><img id="sprite" class="breathe"><div class="lid" id="lidL"></div><div class="lid" id="lidR"></div></div>
    <div class="ctrl">
      <div class="btnrow" id="fbtns"></div>
      <div class="playbar"><button class="fbtn on" id="autoBtn">自动播放：开</button><label style="font-size:12px;color:#666">速度 <input id="speed" type="range" min="300" max="1800" value="900" step="100" dir="rtl"></label><button class="fbtn" id="blinkBtn">演示眨眼</button></div>
      <div class="hint" id="hint"></div>
      <div class="hint">当前帧：<b id="fname">待机</b> · 形象：<b id="pname"></b></div>
      <div class="hint">序列：待机 → 迈步 → 待机 → 伸懒腰 → 待机 → 警觉 → 待机 → 跳跃 → 待机</div>
    </div>
  </div>
</div>
<h2>升级后的 6 阶段形态 <span class="tag">Lv.10 起元素显著增多</span></h2>
<div class="card"><div class="grid" id="grid"></div></div>
<h2>需要你确认</h2>
<div class="card">
  <label class="ck"><input type="checkbox" data-c="1"> ① 动作帧姿态差异明显，序列播放不抽搐、形象不跳变</label>
  <label class="ck"><input type="checkbox" data-c="2"> ② 待机 + 眨眼 + 呼吸的灵动感足够，不再是静态贴图</label>
  <label class="ck"><input type="checkbox" data-c="3"> ③ Lv.10 往后四个形态剪影差异明显</label>
  <label class="ck"><input type="checkbox" data-c="4"> ④ 元素数量逐级增多、Lv.20 够强壮威风</label>
  <button class="copy" id="copy">复制确认结果</button><div class="hint" id="out"></div>
</div>
</div><script>
const DATA=__DATA__, NAMES=__NAMES__, SN=__SN__, SD=__SD__, IDS=__IDS__, ACT=__ACT__, AN=__AN__, STAGES=__STAGES__;
let cur=IDS[0], frame='idle', auto=true, idx=0, timer=0;
const SEQ=['idle','step','idle','stretch','idle','alert','idle','jump','idle'];
const $=id=>document.getElementById(id);
$('tabs').innerHTML=IDS.map(t=>`<button class="tab ${t===cur?'on':''}" data-t="${t}">${NAMES[t]}</button>`).join('');
$('tabs').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;cur=b.dataset.t;idx=0;frame='idle';draw();};
$('fbtns').innerHTML=ACT.map(a=>`<button class="fbtn ${a===frame?'on':''}" data-f="${a}">${AN[a]}</button>`).join('');
$('fbtns').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;auto=false;clearTimeout(timer);$('autoBtn').classList.remove('on');$('autoBtn').textContent='自动播放：关';setFrame(b.dataset.f);};
$('autoBtn').onclick=()=>{auto=!auto;$('autoBtn').classList.toggle('on',auto);$('autoBtn').textContent='自动播放：'+(auto?'开':'关');if(auto){clearTimeout(timer);next();}};
$('blinkBtn').onclick=()=>{$('lidL').style.left='36%';$('lidL').style.top='33%';$('lidR').style.left='55%';$('lidR').style.top='33%';[$('lidL'),$('lidR')].forEach(d=>{d.classList.remove('blink');void d.offsetWidth;d.classList.add('blink');setTimeout(()=>d.classList.remove('blink'),260);});};
function setFrame(f){frame=f;const im=$('sprite');im.src=DATA[cur][f];im.className=f==='idle'?'breathe':'';
  if(f==='jump')im.style.transform='translateY(-16px)';else if(f==='stretch')im.style.transform='scaleX(1.05)';else im.style.transform='';
  $('fname').textContent=AN[f];document.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===f));
  $('hint').textContent=SD[f]||'';}
function next(){if(!auto)return;idx=(idx+1)%SEQ.length;setFrame(SEQ[idx]);timer=setTimeout(next,Number($('speed').value));}
function draw(){$('pname').textContent=NAMES[cur];document.querySelectorAll('[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===cur));
  $('grid').innerHTML=STAGES.map(s=>`<div class="cell ${['lv10f','lv10d','lv15','lv20'].includes(s)?'hi':''}"><img src="${DATA[cur]['stage'][s]}"><b>${SN[s]}</b><span>${SD[s]}</span></div>`).join('');
  setFrame(frame);}
$('speed').oninput=()=>{if(auto){clearTimeout(timer);next();}};
$('copy').onclick=()=>{const r=[...document.querySelectorAll('[data-c]')].map(c=>(c.dataset.c)+'. '+(c.checked?'通过':'不通过')+' - '+c.textContent.trim().slice(4)).join('\n');
  $('out').textContent=r;navigator.clipboard&&navigator.clipboard.writeText(r);};
draw();next();
</script></body></html>'''


def main():
    os.makedirs(OUT, exist_ok=True)
    data = {}
    for tid in IDS:
        data[tid] = {'stage': {}}
        idle = os.path.join(ROOT, 'public', 'avatars', tid + '-lv1.webp')
        data[tid]['idle'] = b64(idle)
        for act in ACTIONS[1:]:
            src = os.path.join(FRAMES, f'{tid}-f-{act}.png')
            dst = os.path.join(OUT, f'{tid}-f-{act}.webp')
            with open(dst, 'wb') as f:
                f.write(encode(fit(cutout(src))))
            data[tid][act] = b64(dst)
        for s in STAGES:
            data[tid]['stage'][s] = b64(os.path.join(ROOT, 'public', 'avatars', f'{tid}-{s}.webp'))
        print(f'{tid:14s} 4 frames OK')
    sd = dict(STAGE_DESC)
    sd.update({'idle': '待机帧复用当前立绘，配合呼吸与随机微动作', 'step': '抬前爪迈步，重心前移',
               'stretch': '前身压低、后身抬高、脊背拉伸', 'alert': '侧身张望、耳竖起、一爪前踏',
               'jump': '四足离地腾空、尾上扬'})
    html = (HTML.replace('__DATA__', json.dumps(data, ensure_ascii=False))
            .replace('__NAMES__', json.dumps(NAMES, ensure_ascii=False))
            .replace('__SN__', json.dumps(STAGE_NAMES, ensure_ascii=False))
            .replace('__SD__', json.dumps(sd, ensure_ascii=False))
            .replace('__IDS__', json.dumps(IDS)).replace('__ACT__', json.dumps(ACTIONS))
            .replace('__AN__', json.dumps(ACTION_NAMES, ensure_ascii=False))
            .replace('__STAGES__', json.dumps(STAGES)))
    with open(PREVIEW, 'w', encoding='utf-8') as f:
        f.write(html)
    print('preview ->', PREVIEW, os.path.getsize(PREVIEW) // 1024, 'KB')


if __name__ == '__main__':
    main()
