import { AVATAR_MAX_KB, MAX_INPUT_BYTES } from '../core/foods';

export interface AvatarResult { dataUrl: string; warning?: string; width: number; height: number }

/** 拖入图片 → 裁边 → 等比缩放 → WebP(≤120KB) → data URL，直接存进 save.json */
export async function processAvatar(file: File, removeWhite = false): Promise<AvatarResult> {
  if (file.size > MAX_INPUT_BYTES) throw new Error('图片超过 10MB，请换一张小一点的');
  const bmp = await createImageBitmap(file);
  const ratio = bmp.width / bmp.height;
  const warning = ratio > 2 || ratio < 0.5 ? '图片比例太极端，桌宠可能变形' : undefined;

  let scale = Math.min(256 / bmp.width, 256 / bmp.height, 1);
  let w = Math.max(1, Math.round(bmp.width * scale));
  let h = Math.max(1, Math.round(bmp.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('浏览器不支持图片处理');
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  if (removeWhite) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 244 && d[i + 1] > 244 && d[i + 2] > 244 && d[i + 3] > 200) d[i + 3] = 0;
    }
    ctx.putImageData(img, 0, 0);
  }

  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/webp', quality);
  // 强制满足联机体积上限：先降质量，再降尺寸
  while (kb(dataUrl) > AVATAR_MAX_KB && quality > 0.35) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL('image/webp', quality);
  }
  while (kb(dataUrl) > AVATAR_MAX_KB && w > 96) {
    const next = document.createElement('canvas');
    w = Math.round(w * 0.8); h = Math.round(h * 0.8);
    next.width = w; next.height = h;
    next.getContext('2d')!.drawImage(canvas, 0, 0, w, h);
    dataUrl = next.toDataURL('image/webp', 0.7);
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d')!.drawImage(next, 0, 0);
  }
  if (kb(dataUrl) > AVATAR_MAX_KB) throw new Error('图片压缩后仍超过 120KB，请换一张简单的图');
  return { dataUrl, warning, width: w, height: h };
}

function kb(dataUrl: string): number {
  const i = dataUrl.indexOf(',');
  return Math.round((dataUrl.length - i - 1) * 0.75 / 1024);
}
