/** 正式版只认独立的加密存档。旧版 save.json 和备份始终不参与读写。 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { validateSave, upgradeInventory } = require('./authority.cjs');
const owner = crypto.createPublicKey({ key: require('./owner-public.json'), format: 'jwk' });

/** 文件摘要用于修改器检查备份完整性，游戏仍须独立验证认证标签。 */
function digest(text) {
  return crypto.createHash('sha256').update(text).digest('base64');
}

/** 每次写入重新生成密钥和随机数。系统只封装密钥，修改器只能解开必要摘要。 */
function seal(data, storage) {
  validateSave(data);
  const key = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const wrapped = storage.encryptString(key.toString('base64')).toString('base64');
  const { name, level, exp, branch } = data.pet;
  const summary = JSON.stringify({ name, level, exp, branch, active: data.idle.active });
  const meta = crypto.publicEncrypt({ key: owner, oaepHash: 'sha256' }, Buffer.from(summary)).toString('base64');
  const header = ['PA3', wrapped, meta].join('\n');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(header));
  const payload = Buffer.concat([iv, cipher.update(JSON.stringify(data)), cipher.final(), cipher.getAuthTag()]);
  const body = header + '\n' + payload.toString('base64');
  return body + '\n' + digest(body);
}

/** 只允许持有授权私钥的修改器为这份密文指定一次等级，签名不能移植到别的存档。 */
function unseal(text, storage) {
  const parts = text.split('\n');
  const [magic, wrapped, meta, payload, hash, level, signature] = parts;
  if (magic !== 'PA3' || ![5, 7].includes(parts.length) || digest(parts.slice(0, 4).join('\n')) !== hash ||
      [wrapped,meta,payload,signature].some(s=>s !== undefined && (!s || Buffer.from(s,'base64').toString('base64') !== s)))
    throw new Error('存档格式或摘要错误');
  const key = Buffer.from(storage.decryptString(Buffer.from(wrapped, 'base64')), 'base64');
  const raw = Buffer.from(payload, 'base64');
  if (raw.toString('base64') !== payload || raw.length < 29) throw new Error('存档密文错误');
  const cipher = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
  cipher.setAAD(Buffer.from([magic, wrapped, meta].join('\n')));
  cipher.setAuthTag(raw.subarray(-16));
  const save = JSON.parse(Buffer.concat([cipher.update(raw.subarray(12, -16)), cipher.final()]).toString('utf8'));
  // 仅在认证成功后补齐旧版六种库存，后续仍然校验全部计数及原密文上的调级签名。
  upgradeInventory(save.inventory);
  validateSave(save);
  if (parts.length === 7) {
    const command = Buffer.from('PetArena.Level.v1\n' + hash + '\n' + level);
    if (!/^(?:[1-9]|[1-4]\d|50)$/.test(level) ||
        !crypto.verify('sha256', command, owner, Buffer.from(signature, 'base64')))
      throw new Error('调级签名无效');
    save.pet.level = Number(level);
  }
  return save;
}

/** 启动时只读一次。发现损坏、跨账户或运行中被替换时停止写入，避免损坏真实进度。 */
function openSave(folder, storage, defaults) {
  if (!storage.isEncryptionAvailable()) throw new Error('Windows 账户加密服务不可用');
  const file = path.join(folder, 'save.pa3');
  fs.mkdirSync(folder, { recursive: true });
  let previous = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  let current = previous === null ? defaults() : unseal(previous, storage);
  /** 同目录原子替换，落盘成功后再更新内存快照。 */
  function write(next) {
    const encoded = seal(next, storage);
    if ((fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null) !== previous)
      throw new Error('存档已被外部修改，请退出检查');
    const tmp = file + '.' + crypto.randomUUID() + '.tmp';
    // 先独占创建，只有本次成功创建的临时文件才允许在写盘失败时清理。
    const fd = fs.openSync(tmp, 'wx');
    try {
      try {
        fs.writeFileSync(fd, encoded);
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      fs.renameSync(tmp, file);
    } catch (error) {
      try { fs.unlinkSync(tmp); } catch { /* 保留原始写入错误，绝不删除正式存档。 */ }
      throw error;
    }
    previous = encoded;
    current = next;
    return true;
  }
  return { read: () => current, write };
}

module.exports = { openSave, seal, unseal };
