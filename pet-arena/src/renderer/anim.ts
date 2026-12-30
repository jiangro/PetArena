import { FORMS } from '../core/forms';
import type { FormKey } from '../core/types';
import { rig } from './rig';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const ACTION_MAP: Record<string, 'breathe' | 'walk' | 'stretch' | 'yawn' | 'sleep' | 'eat' | 'jump' | 'hit' | 'alert'> = {
  breathe: 'breathe', walk: 'walk', jump: 'jump', sleep: 'sleep', eat: 'eat', hit: 'hit',
  stretch: 'stretch', yawn: 'yawn', alert: 'alert'
};

export function setIdleEnabled(_v: boolean): void { /* 灵动系统自带随机微动作调度 */ }

/** 形态：换真实阶段立绘（由 rig.setStage 完成），这里只调体型与名牌；不再叠加纯光环装饰 */
export function setForm(key: FormKey, sizePercent = 100): void {
  const wrap = $('petWrap'), deco = $('deco'), badge = $('formBadge');
  const f = FORMS[key];
  wrap.style.transform = `scale(${f.scale * sizePercent / 100})`;
  deco.innerHTML = '';
  badge.textContent = f.label;
  badge.style.display = 'none';
}

export function playAction(name: string): void {
  const a = ACTION_MAP[name];
  if (a) rig().play(a);
}

export function startIdle(): void {
  rig().start();
}

function particle(x: number, y: number, color: string, n = 16, spread = 80): void {
  const root = $('root');
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'spark';
    const a = Math.random() * Math.PI * 2, r = spread * (0.4 + Math.random());
    d.style.cssText = `left:${x}px;top:${y}px;background:${color};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px`;
    root.appendChild(d);
    window.setTimeout(() => d.remove(), 800);
  }
}

/** 跨形态变身：白光 → 亮度脉冲 → 装饰层淡入 + 提示 */
export function morph(label = '进化！'): void {
  const root = $('root'), wrap = $('petWrap');
  const flash = document.createElement('div');
  flash.className = 'flash';
  root.appendChild(flash);
  wrap.classList.remove('morph'); void wrap.offsetWidth; wrap.classList.add('morph');
  const tag = document.createElement('div');
  tag.className = 'formtag'; tag.textContent = label;
  tag.style.cssText = 'left:70px;top:18px';
  root.appendChild(tag);
  particle(120, 130, '#ffd06a', 18, 90);
  window.setTimeout(() => { flash.remove(); tag.remove(); wrap.classList.remove('morph'); }, 1500);
}

export function celebrate(text: string): void {
  const root = $('root');
  const tag = document.createElement('div');
  tag.className = 'formtag'; tag.textContent = text;
  tag.style.cssText = 'left:52px;top:16px';
  root.appendChild(tag);
  playAction('jump');
  particle(120, 130, '#f08a3c', 20, 100);
  window.setTimeout(() => tag.remove(), 1500);
}

export function bubble(text: string, ms = 2200): void {
  const b = $('bubble');
  b.textContent = text;
  b.classList.add('show');
  window.setTimeout(() => b.classList.remove('show'), ms);
}

/** 挂机：桌宠头顶冒出「+N EXP」飘字，与 5 秒一点经验的结算节奏对齐 */
export function idleExp(n: number): void {
  const d = document.createElement('div');
  d.className = 'expfloat';
  d.textContent = `+${n} EXP`;
  d.style.cssText = `left:${54 + Math.random() * 44}px;top:${64 + Math.random() * 20}px`;
  $('root').appendChild(d);
  window.setTimeout(() => d.remove(), 1350);
}

/** 挂机：切换桌宠的修行光环与状态角标 */
export function setIdleVisual(active: boolean, paused = false): void {
  $('pet').classList.toggle('idling', active);
  const badge = $('idleBadge');
  // 结算时钟每秒触发，状态未变时不替换文字节点。
  if (badge.hidden === active) badge.hidden = !active;
  if (active) {
    const label = paused ? '挂机暂停 · 喂点东西' : '挂机修炼中 · +12 EXP/分';
    if (badge.textContent !== label) badge.textContent = label;
    badge.classList.toggle('paused', paused);
  }
}

/*
 * 攻击特效模块（fx.ts）刻意留空：
 * previews/actions-fx-preview.html 里的 8 个技能特效 + 5 个战斗反馈
 * 需要用户逐项确认后，才按确认结果移植进这里，避免做完再返工。
 */
