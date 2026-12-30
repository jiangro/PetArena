# -*- coding: utf-8 -*-
"""把 assets/avatars/evolution/evo-<id>-<lv30|lv40|lv50>.png 抠图压缩为
public/avatars/<id>-<stage>.webp，并输出 18 张新形态总览网格。

用法：python tools/evolve_stages.py
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prepare_avatars import cutout, fit, encode, IDS, NAMES, ROOT  # noqa: E402

RAW = os.path.join(ROOT, 'assets', 'avatars', 'evolution')
OUT = os.path.join(ROOT, 'public', 'avatars')
PREVIEWS = os.path.join(os.path.dirname(ROOT), 'previews')
STAGES = ['lv30', 'lv40', 'lv50']
STAGE_NAMES = {'lv30': 'Lv.30 觉醒 / 超频', 'lv40': 'Lv.40 极相 / 主宰', 'lv50': 'Lv.50 终焉 / 完全超越'}
FONT = 'C:/Windows/Fonts/msyh.ttc'


def font(px):
    try:
        return ImageFont.truetype(FONT, px)
    except OSError:
        return ImageFont.load_default()


def pick(tid, stage):
    """同形象同阶段有多张样张时选正式版；水系 lv40/lv50 用姿态差异更强的 c 版。"""
    cand = [f for f in os.listdir(RAW) if f.startswith('evo-' + tid + '-' + stage) and f.endswith('.png')]
    prefer_c = tid == 'mecha-water' and stage in ('lv40', 'lv50')
    cand.sort(key=lambda x: (0 if (prefer_c and x.endswith('c.png')) else (2 if 'b.png' in x else 1), x))
    return os.path.join(RAW, cand[0]) if cand else None


def clean_white(img: Image.Image) -> Image.Image:
    """个别样张白棚底被悬浮部件分隔，flood fill 漏掉；近白像素补透明。"""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a > 40 and r > 236 and g > 236 and b > 236:
                px[x, y] = (r, g, b, 0)
    return img


def main():
    os.makedirs(PREVIEWS, exist_ok=True)
    done = []
    for tid in IDS:
        for stage in STAGES:
            src = pick(tid, stage)
            if not src:
                print('MISSING', tid, stage)
                continue
            img = fit(cutout(src))
            if tid == 'mecha-grass' and stage == 'lv50':
                img = clean_white(img)
            data = encode(img)
            dst = os.path.join(OUT, tid + '-' + stage + '.webp')
            with open(dst, 'wb') as f:
                f.write(data)
            done.append((tid + '-' + stage, len(data) / 1024))
    print('encoded:', len(done), 'files')
    for k, kb in done:
        print(f'  {k:26s} {kb:.1f} KB')

    # 6 形象 × 3 新阶段总览（真实 256px 资源）
    cw, ch = 200, 228
    g = Image.new('RGB', (cw * len(STAGES) + 150, ch * len(IDS)), '#f4f5f7')
    d = ImageDraw.Draw(g)
    for c, s in enumerate(STAGES):
        d.text((150 + c * cw + 8, 6), STAGE_NAMES[s], fill='#222', font=font(14))
    for r, tid in enumerate(IDS):
        d.text((8, r * ch + 92), NAMES[tid], fill='#222', font=font(15))
        for c, s in enumerate(STAGES):
            p = os.path.join(OUT, f'{tid}-{s}.webp')
            if not os.path.exists(p):
                continue
            im = Image.open(p).convert('RGBA')
            bg = Image.new('RGBA', im.size, '#e9edf2')
            bg.alpha_composite(im)
            im = bg.convert('RGB')
            im.thumbnail((180, 180), Image.LANCZOS)
            x = 150 + c * cw + (cw - im.width) // 2
            g.paste(im, (x, r * ch + 26))
    out = os.path.join(PREVIEWS, 'evolution-grid.png')
    g.save(out)
    print('grid ->', out, g.size)


if __name__ == '__main__':
    main()
