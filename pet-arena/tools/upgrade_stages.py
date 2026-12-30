"""把 assets/avatars/upgrade/*-v2.png 抠图压缩后覆盖 public/avatars 对应阶段资源，
并输出升级前后对比拼图，用于检查 10 级往后四个形态的剪影差异是否明显。

用法：python tools/upgrade_stages.py
"""
import os
from PIL import Image, ImageDraw, ImageFont
from prepare_avatars import cutout, fit, encode, IDS, STAGES, NAMES, STAGE_NAMES, ROOT

UPGRADE = os.path.join(ROOT, 'assets', 'avatars', 'upgrade')
BACKUP = os.path.join(ROOT, 'assets', 'avatars', 'backup')
OUT = os.path.join(ROOT, 'public', 'avatars')
PREVIEWS = os.path.join(os.path.dirname(ROOT), 'previews')
FONT = 'C:/Windows/Fonts/msyh.ttc'


def font(px):
    try:
        return ImageFont.truetype(FONT, px)
    except OSError:
        return ImageFont.load_default()


def tile(path, size=190):
    im = Image.open(path).convert('RGBA')
    im.thumbnail((size, size), Image.LANCZOS)
    c = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    c.paste(im, ((size - im.width) // 2, (size - im.height) // 2), im)
    return c


def main():
    os.makedirs(BACKUP, exist_ok=True)
    os.makedirs(PREVIEWS, exist_ok=True)
    done = []
    for fn in sorted(os.listdir(UPGRADE)):
        if not fn.endswith('-v2.png') or fn.startswith('_'):
            continue
        key = fn[:-7]                      # mecha-fire-lv10f
        dst = os.path.join(OUT, key + '.webp')
        if os.path.exists(dst) and not os.path.exists(os.path.join(BACKUP, key + '.webp')):
            with open(dst, 'rb') as f, open(os.path.join(BACKUP, key + '.webp'), 'wb') as g:
                g.write(f.read())
        data = encode(fit(cutout(os.path.join(UPGRADE, fn))))
        with open(dst, 'wb') as f:
            f.write(data)
        done.append((key, len(data) / 1024))
    print('upgraded:', len(done), 'files')
    for k, kb in done:
        print(f'  {k:24s} {kb:.1f} KB')

    # 单形象 6 阶段横排（机甲·火）
    w, h = 220, 250
    sheet = Image.new('RGB', (w * 6, h), '#f4f5f7')
    d = ImageDraw.Draw(sheet)
    for i, s in enumerate(STAGES):
        p = os.path.join(OUT, f'mecha-fire-{s}.webp')
        sheet.paste(tile(p, 200).convert('RGB'), (i * w + 10, 6))
        d.text((i * w + 10, 212), STAGE_NAMES[s], fill='#222', font=font(15))
    sheet.save(os.path.join(PREVIEWS, 'upgrade-chain-mecha-fire.png'))
    print('chain ->', os.path.join(PREVIEWS, 'upgrade-chain-mecha-fire.png'), sheet.size)

    # 6 形象 × 4 高级阶段网格
    high = ['lv10f', 'lv10d', 'lv15', 'lv20']
    cw, ch = 200, 228
    grid = Image.new('RGB', (cw * len(high) + 130, ch * len(IDS)), '#f4f5f7')
    dg = ImageDraw.Draw(grid)
    for r, tid in enumerate(IDS):
        dg.text((8, r * ch + 90), NAMES[tid], fill='#222', font=font(16))
        for c, s in enumerate(high):
            x = 130 + c * cw
            p = os.path.join(OUT, f'{tid}-{s}.webp')
            grid.paste(tile(p, 180).convert('RGB'), (x + 10, r * ch + 4))
            dg.text((x + 10, r * ch + 190), STAGE_NAMES[s], fill='#444', font=font(14))
    grid.save(os.path.join(PREVIEWS, 'upgrade-grid.png'))
    print('grid ->', os.path.join(PREVIEWS, 'upgrade-grid.png'), grid.size)


if __name__ == '__main__':
    main()
