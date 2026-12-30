import { AVATAR_TEMPLATES, frameAvatar, stageAvatar } from '../core/forms';
import type { FormKey } from '../core/types';

export type RigElement = import('../core/catalog').Kind;
export type RigAction = 'breathe' | 'walk' | 'stretch' | 'yawn' | 'sleep' | 'eat' | 'jump' | 'hit' | 'alert';
type FrameKey = 'idle' | 'step' | 'stretch' | 'alert' | 'jump' | 'yawn' | 'sleep' | 'eat' | 'hit' | 'breathe';

interface FrameStep { frame: FrameKey; ms: number }

const COLOR: Record<RigElement, string> = {
  fire: '#ff9a45', grass: '#8ccf9b', water: '#8ed6f2', bolt:'#ffd64b', ice:'#9fefff', wind:'#63ffca', dark:'#be83ff', light:'#fff3b5', metal:'#ffb542'
};
const ACTIONS: RigAction[] = ['breathe', 'walk', 'stretch', 'yawn', 'sleep', 'eat', 'jump', 'hit', 'alert'];
// 成长形态有独立哈欠、睡眠、进食和受击姿态，无需借用其他动作。
const GROWTH_FRAMES = ['step', 'stretch', 'alert', 'jump', 'yawn', 'sleep', 'eat', 'hit', 'breathe'] as const;
const s = (frame: FrameKey, ms: number): FrameStep => ({ frame, ms });

/** 关键帧序列：真实姿态帧按时间轴切换，动作 class 只做位移/形变辅助 */
const TIMELINE: Record<RigAction, FrameStep[]> = {
  breathe: [],
  walk:    [s('step', 240), s('idle', 160), s('step', 240), s('idle', 160), s('step', 240), s('idle', 180)],
  stretch: [s('stretch', 900), s('idle', 300)],
  yawn:    [s('stretch', 1000), s('idle', 260)],
  sleep:   [s('idle', 2000)],
  eat:     [s('step', 240), s('idle', 220), s('step', 240), s('idle', 220)],
  jump:    [s('idle', 130), s('jump', 430), s('idle', 260)],
  hit:     [s('alert', 180), s('idle', 320)],
  alert:   [s('alert', 900), s('idle', 220)]
};
const HOLD: Record<RigAction, number> = {
  breathe: 0, walk: 380, stretch: 260, yawn: 240, sleep: 0,
  eat: 280, jump: 60, hit: 60, alert: 120
};
/** 坐姿呼吸作为一次待机微动作，播放结束后恢复本级立绘。 */
const GROWTH_TIMELINE: Record<RigAction, FrameStep[]> = {
  ...TIMELINE,
  breathe: [s('breathe', 1800), s('idle', 0)],
  yawn: [s('yawn', 1000), s('idle', 0)],
  sleep: [s('sleep', 2000), s('idle', 0)],
  eat: [s('eat', 960), s('idle', 0)],
  hit: [s('hit', 240), s('idle', 0)]
};

/**
 * 灵动系统 v2：关键帧序列动画。
 * 不再切割图片做头身分层 —— 待机帧是当前阶段的实体立绘，
 * 迈步 / 伸懒腰 / 警觉 / 跳跃是 4 张独立生成的真实姿态帧，按时间轴调度；
 * 眨眼、元素粒子、核心脉动、视线跟随、弹簧倾斜、随机微动作叠加在上层。
 */
export class LivelyRig {
  private root: HTMLElement;
  private sprite: HTMLImageElement;
  private overlay: HTMLElement;
  private lidL!: HTMLElement;
  private lidR!: HTMLElement;
  private core!: HTMLElement;
  private shadow!: HTMLElement;
  private gaze!: HTMLElement;
  private element: RigElement = 'fire';
  private state: RigAction = 'breathe';
  private frames: Partial<Record<FrameKey, string>> = {};
  private growth = false;
  private cache = new Map<string, HTMLImageElement>();
  private curFrame: FrameKey = 'idle';
  private timeline: FrameStep[] = [];
  private tlIdx = 0;
  private tlAt = 0;
  private actionEnd = 0;
  private raf = 0;
  private last = 0;
  private tTilt = 0; private cTilt = 0;
  private nextBlink = 0;
  private nextParticle = 0;
  private nextMicro = 0;
  private running = false;
  // 面板和对战共用一个窗口，切换时只暂停桌宠动效，不影响真实时间结算。
  private layer = document.getElementById('petLayer')!;
  private visibility = new MutationObserver(() => this.syncVisibility());
  private stageKey = '';

  constructor() {
    this.root = document.getElementById('pet') as HTMLElement;
    this.sprite = document.getElementById('petImg') as HTMLImageElement;
    this.overlay = document.getElementById('rigOverlay') as HTMLElement;
    this.buildOverlay();
    document.addEventListener('mousemove', e => this.onMouse(e));
  }

  private buildOverlay(): void {
    const mk = (cls: string, css: string) => {
      const d = document.createElement('div');
      d.className = cls; d.style.cssText = css;
      this.overlay.appendChild(d); return d;
    };
    this.lidL = mk('lid', 'left:36%;top:31%;');
    this.lidR = mk('lid', 'left:57%;top:31%;');
    this.core = mk('core', '');
    this.shadow = mk('shadow', '');
    this.gaze = mk('gaze', '');
  }

  /** 每次换形象时重建帧表，避免上一只宠物或上一阶段的姿态残留。 */
  setStage(templateId: number, form: FormKey, element: RigElement, rare:boolean|number=false): void {
    // 连续切换/反复 renderAll 时，参数没变就不要强制重设图片 src（重设会短暂空白、触发重复解码）
    const key = `${templateId}|${form}|${element}|${rare}`;
    if (key === this.stageKey) return;
    this.stageKey = key;
    const t = AVATAR_TEMPLATES[Math.max(0, Math.min(AVATAR_TEMPLATES.length - 1, templateId))];
    this.element = element;
    this.frames = { idle: stageAvatar(templateId, form, rare) };
    // 所有动作均基于成长形态，其他阶段保留自己的立绘，避免动作时降阶。
    this.growth = form === 'lv5';
    this.root.classList.add('beast');
    const keys = this.growth ? GROWTH_FRAMES : [];
    for (const a of keys) this.frames[a] = frameAvatar(t, a, rare);
    this.timeline = [];
    this.actionEnd = 0;
    this.state = 'breathe';
    this.root.classList.remove(...ACTIONS);
    this.root.classList.add('breathe');
    // 切换形态后释放旧帧引用，避免浏览图鉴后长期保留所有已访问宠物的解码图。
    this.cache.clear();
    this.preload();
    this.overlay.style.setProperty('--pt-color', COLOR[element]);
    this.core.style.background = `radial-gradient(circle, ${COLOR[element]} 0%, transparent 70%)`;
    this.gaze.style.background = COLOR[element];
    this.curFrame = 'idle';
    this.showFrame('idle', true);
  }

  /** 兼容旧调用：只给图片时用幼年立绘作为待机帧 */
  setImage(src: string, element: RigElement, form: FormKey): void {
    const i = AVATAR_TEMPLATES.findIndex(t => src.includes(t.id));
    this.setStage(i < 0 ? 0 : i, form, element);
  }

  private preload(): void {
    for (const src of Object.values(this.frames)) {
      // 当前立绘由可见 img 自己加载，预解码仅用于动作切帧。
      if (!src || src === this.frames.idle || this.cache.has(src)) continue;
      const im = new Image();
      im.src = src;
      this.cache.set(src, im);
      const p = im.decode?.();
      if (p) void p.catch(() => { /* 解码失败时仍可回退到 img.src */ });
    }
  }

  private showFrame(key: FrameKey, force = false): void {
    if (!force && this.curFrame === key) return;
    this.curFrame = key;
    const src = this.frames[key] || this.frames.idle;
    if (src && this.sprite.getAttribute('src') !== src) this.sprite.src = src;
  }

  private onMouse(e: MouseEvent): void {
    // 面板上移动鼠标时无需测量隐藏桌宠的位置。
    if (this.layer.hidden) return;
    const r = this.root.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(1, r.width);
    const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(1, r.height);
    this.tTilt = Math.max(-2.2, Math.min(2.2, dx * 4));
    this.gaze.style.transform = `translate(${Math.max(-5, Math.min(5, dx * 10))}px, ${Math.max(-4, Math.min(4, dy * 7))}px)`;
  }

  play(action: RigAction): void {
    this.root.classList.remove(...ACTIONS);
    void this.root.offsetWidth;
    this.root.classList.add(action);
    this.state = action;
    this.timeline = (this.growth ? GROWTH_TIMELINE : TIMELINE)[action].slice();
    this.tlIdx = 0;
    this.tlAt = performance.now();
    this.actionEnd = 0;
    if (this.timeline.length === 0) {
      this.showFrame('idle', true);
      if (action !== 'breathe') this.actionEnd = this.tlAt + (action === 'sleep' ? 2000 : 1000);
    }
    if (action !== 'breathe') {
      this.emit(action === 'jump' || action === 'hit' ? 8 : 4);
      this.nextMicro = performance.now() + 2500 + Math.random() * 4000;
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.play('breathe');
    this.nextBlink = performance.now() + 1800 + Math.random() * 2500;
    this.nextParticle = performance.now() + 400;
    this.nextMicro = performance.now() + 3500 + Math.random() * 3500;
    this.visibility.observe(this.layer, { attributes:true, attributeFilter:['hidden'] });
    document.addEventListener('visibilitychange', this.syncVisibility);
    this.syncVisibility();
  }

  /** 隐藏时取消帧请求，重新显示时从当前立绘继续，避免短时间内补放过期动作。 */
  private syncVisibility = (): void => {
    cancelAnimationFrame(this.raf);
    if (!this.running || this.layer.hidden || document.hidden) return;
    if (this.last && performance.now() - this.last > 1000) {
      this.play('breathe');
      this.nextMicro = performance.now() + 3500;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  /** 动作和鼠标跟随保持逐帧响应，静止时的小幅倾斜最多每秒更新约 30 次。 */
  private loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.state === 'breathe' && Math.abs(this.tTilt - this.cTilt) < 0.65 && now - this.last < 32) return;
    this.tick(now);
  };

  private tick(now: number): void {
    const dt = Math.min(50, now - this.last || 16);
    this.last = now;
    // 帧时间轴
    if (this.timeline.length) {
      if (now >= this.tlAt) {
        const step = this.timeline[this.tlIdx];
        this.showFrame(step.frame);
        this.tlIdx++;
        if (this.tlIdx >= this.timeline.length) {
          this.timeline = [];
          this.actionEnd = now + HOLD[this.state];
        } else {
          this.tlAt = now + step.ms;
        }
      }
    } else if (this.actionEnd && now >= this.actionEnd) {
      this.actionEnd = 0;
      if (this.state !== 'breathe') this.play('breathe');
    }
    // 整图弹簧倾斜（不再切割头层）
    const sway = this.state === 'breathe' ? Math.sin(now / 1600) * 0.6 : 0;
    const k = Math.min(1, dt / 110);
    this.cTilt += (this.tTilt + sway - this.cTilt) * k;
    this.root.style.setProperty('--tilt', this.cTilt.toFixed(2) + 'deg');
    // 眨眼
    if (now > this.nextBlink) {
      this.blink();
      this.nextBlink = now + 2200 + Math.random() * 3800;
    }
    // 元素粒子
    if (now > this.nextParticle) {
      this.emit(1);
      this.nextParticle = now + 380 + Math.random() * 260;
    }
    // 随机 idle 微动作
    if (this.state === 'breathe' && now > this.nextMicro) {
      const pool: RigAction[] = ['stretch', 'yawn', 'walk', 'alert', 'jump'];
      if (this.growth) pool.push('sleep');
      this.play(pool[Math.floor(Math.random() * pool.length)]);
    }
  }

  private blink(): void {
    [this.lidL, this.lidR].forEach(d => {
      d.classList.remove('blink'); void d.offsetWidth; d.classList.add('blink');
      window.setTimeout(() => d.classList.remove('blink'), 260);
    });
  }

  private emit(n: number): void {
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      d.className = 'pt';
      const x = 28 + Math.random() * 44;
      const y = 52 + Math.random() * 22;
      d.style.cssText = `left:${x}%;top:${y}%;--dx:${(Math.random() * 44 - 22).toFixed(0)}px;animation-delay:${(i * 90)}ms`;
      this.overlay.appendChild(d);
      window.setTimeout(() => d.remove(), 3000);
    }
  }

  destroy(): void {
    this.visibility.disconnect();
    document.removeEventListener('visibilitychange', this.syncVisibility);
    cancelAnimationFrame(this.raf);
    this.running = false;
  }
}

let _rig: LivelyRig | null = null;
export function rig(): LivelyRig {
  if (!_rig) _rig = new LivelyRig();
  return _rig;
}
