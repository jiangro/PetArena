export type Element = 'normal' | 'fire' | 'grass' | 'water' | 'bolt' | 'ice' | 'wind' | 'dark' | 'light' | 'metal';
export type Branch = null | 'flame' | 'armor';
export type FormKey = 'lv1' | 'lv5' | 'lv10f' | 'lv10d' | 'lv15' | 'lv20' | 'lv30' | 'lv40' | 'lv50';
export type Tone = 'none' | 'warm' | 'cool';

export interface Tendency { hp: number; atk: number; def: number; spd: number }

export interface Pet {
  name: string;
  level: number;
  exp: number;
  element: Element;
  satiety: number;
  /** 自然消耗已结算到的时间。旧档缺失时从上次成功写档开始计算。 */
  satietyAt?: number;
  intimacy: number;
  branch: Branch;
  tendency: Tendency;
  size: number;
  tone: Tone;
  mirror: boolean;
  showName: boolean;
  avatar: string | null;
  templateId: number;
  /** 仅保存手动选择的招式 ID，未配置的形象使用自动推荐。 */
  loadouts?: import('./catalog').Loadouts;
  lastSeen: number;
  offlineExp: number;
}

export interface Settings {
  alwaysOnTop: boolean;
  opacity: number;
  sound: boolean;
}

export interface Save {
  /** v2.9 起由主进程记录五神兽契约与召唤令。 */
  pacts?: import('./pacts').PactBook;
  /** 背包扩展，旧档由首通记录补齐。食物仍由 inventory 唯一持有。 */
  bag?: import('./bag').Bag;
  /** 旧档首次闯关时才创建，不覆盖历史养成进度。 */
  expedition?: import('./expedition').Progress;
  /** 吞噬记录与等级分离，旧档在首次启动结算时建账。 */
  chroma?: import('./chroma').ChromaBook;
  /** 机铠各自解锁，旧档没有记录时按零胜处理。 */
  workshop?: import('./mecha').Workshop;
  version: number;
  pet: Pet;
  settings: Settings;
  /** 食物库存（v1.4 新增，可选以兼容旧存档）；缺失时读档会补发起始库存 */
  inventory?: Record<string, number>;
  /** 挂机状态（v1.5 新增，可选以兼容旧存档）；缺失时读档会补一个「未挂机」状态 */
  idle?: import('./idle').IdleState;
  window?: { x: number; y: number };
}

export interface FeedResult {
  ok: boolean;
  reason?: string;
  pet: Pet;
  levelsGained: number;
  formChanged: boolean;
}

export interface Peer {
  /** 六只异兽的公开外观，不含背包余额。 */
  colors?:string;
  /** 新版十一位外观协商，仅在两端都支持时启用加成。 */
  skins?:string;
  /** 2.8 起可选的本机统计，缺失时不参与在线榜单。 */
  honors?: import('./bag').Honors;
  id: string; name: string; level: number; templateId: number; ip: string; ts: number;
  /** v2.0：UDP 广播携带的宠物状态，刷新邻居列表时展示 */
  version?: string;
  form?: FormKey;
  element?: string;
  status?: string;
  /** 主动探测回合中是否已回包（内部判定，UI 不展示） */
  fresh?: boolean;
  /** 协议与监听状态用于判断是否需要升级或反向连接。 */
  protocol?: number;
  listening?: boolean;
  busy?: boolean;
  /** 支持新版公平竞技与随机乱斗。旧版缺省时只提供自由对战。 */
  variants?: boolean;
  /** 协议 7 上独立协商天气、被动及三宠接力。 */
  /** 仅双方支持契约时才开放含神兽准入检查的组队和乱斗。 */
  contracts?: boolean;
  strategy?: boolean;
}
export interface NetMessage {
  t: string;
  [key: string]: unknown;
}

declare global {
  interface Window {
    petAPI: {
      /** 电脑本地授权及画面同步。手机浏览器不直接访问桥接对象。 */
      phone(message:Record<string,unknown>):Promise<unknown>;
      onPhone(cb:(event:import('../renderer/phone').PhoneEvent)=>void):()=>void;
      loadSave(): Promise<Save | null>;
      saveData(data: Save, action: import('./authority').SaveAction | null): Promise<boolean>;
      /** 预览和确认都只传兑换码，实际奖励由主进程验签后决定。 */
      gift(code:string,claim:boolean):Promise<import('./gift').GiftResult>;
      setMode(mode: 'pet' | 'panel' | 'battle'): Promise<string>;
      /** 调整对战窗口，返回原生尺寸是否发生变化。 */
      battleSize(direction:'smaller'|'larger'|'reset'):Promise<boolean>;
      /** 调整控制面板，未改变尺寸或已切离面板时返回 false。 */
      panelSize(direction:'smaller'|'larger'|'reset'):Promise<boolean>;
      setAlwaysOnTop(v: boolean): Promise<boolean>;
      setOpacity(v: number): Promise<number>;
      dragWindow(): Promise<boolean>;
      dragEnd(): Promise<boolean>;
      quit(): Promise<void>;
      netStart(p: { id: string; name: string; level: number; templateId: number } & Partial<Peer>): Promise<{ id: string; ips: string[]; port: number; code: string; version: string; protocol: number }>;
      netStop(): Promise<boolean>;
      netState(): Promise<{ role: 'host' | 'client' | null; connected: boolean; listening: boolean; listenError: string; peers: Peer[]; code: string; ips: string[] }>;
      /** 本机宠物状态变化后同步广播资料（等级/形态/属性/挂机状态） */
      netProfile(p: Partial<Peer>): Promise<Peer>;
      /** 主动刷新局域网邻居，返回本轮探测等待时长 */
      netRefresh(): Promise<{ ok: boolean; wait: number }>;
      /** 练习与联机共用席位，竞技配招按实际形象校验。 */
      netPractice(): Promise<boolean>;
      /** 主进程处理秘境和挑战塔，仅返回本次操作结果。 */
      playSolo(action: import('./expedition').SoloAction): Promise<import('./expedition').SoloReply>;
      netChallenge(ip: string, pet: unknown, rule?: import('./modes').Rule, slots?: import('./modes').Preset): Promise<{ ok: boolean; reason?: string; role?: string }>;
      /** 只有当前未过期邀请可应战或拒绝。发起方可以在开战前撤回。 */
      netAccept(inviteId: number, pet: unknown, seed: number, slots?: import('./modes').Preset): Promise<boolean>;
      netReject(inviteId: number): Promise<boolean>;
      netCancelInvite(): Promise<boolean>;
      netSend(obj: unknown): Promise<boolean>;
      netLeave(): Promise<boolean>;
      onPeers(cb: (peers: Peer[]) => void): () => void;
      onMessage(cb: (msg: NetMessage) => void): () => void;
      onNetEnd(cb: (info: { who: string }) => void): () => void;
      onNetRefresh(cb: (info: { count: number }) => void): () => void;
    };
  }
}
