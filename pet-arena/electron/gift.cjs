/** 游戏只携带公开验签材料，沿用授权工具的 RSA 签名，独立前缀区分调级指令。 */
const crypto = require('node:crypto');
const { grantGift } = require('./authority.cjs');
const owner = crypto.createPublicKey({ key:require('./owner-public.json'), format:'jwk' });

/** PA5 在 PA4 的 56 字节后追加 3 个小端短整数，共 62 字节、83 个编码字符。版本前缀也纳入验签。 */
function verifyGift(code) {
  if (typeof code!=='string' || code.length>2048) throw Error('GIFT_INVALID');
  const compact=code.replace(/\s/g,'');
  const parts=/^(PA1\.[A-Za-z0-9_-]{64}|PA2\.[A-Za-z0-9_-]{67}|PA3\.[A-Za-z0-9_-]{70}|PA4\.[A-Za-z0-9_-]{75}|PA5\.[A-Za-z0-9_-]{83})\.([A-Za-z0-9_-]+)$/.exec(compact);
  if (!parts) throw Error('GIFT_INVALID');
  const sig=Buffer.from(parts[2],'base64url');
  if (sig.toString('base64url')!==parts[2] ||
      !crypto.verify('sha256',Buffer.from(parts[1]),owner,sig)) throw Error('GIFT_INVALID');
  const encoded=parts[1].slice(4);
  const body=Buffer.from(encoded,'base64url');
  if (body.toString('base64url')!==encoded) throw Error('GIFT_INVALID');
  const rewards=[body.readUInt32LE(16)];
  for (let offset=20;offset<body.length;offset+=2) rewards.push(body.readUInt16LE(offset));
  return {id:body.subarray(0,16).toString('hex'),rewards};
}

/** 读取、去重、结算、原子写入在同一主进程同步完成，避免同时点击领到两份。 */
function useGift(store,code,claim,now) {
  if (typeof claim!=='boolean') throw Error('GIFT_INVALID');
  const {id,rewards}=verifyGift(code);
  const old=store.read();
  if (now<old.pet.lastSeen) throw Error('系统时间异常，请校准后重启');
  const result=grantGift(old,id,rewards,claim,now);
  if (result.save) store.write(result.save);
  return result;
}

module.exports={useGift};
