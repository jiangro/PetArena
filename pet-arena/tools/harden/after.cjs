/** 在生成便携版之前把 ASAR 头摘要写进 Windows 资源，并关闭正式版的 Node 调试入口。 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const asar = require('@electron/asar');
const { flipFuses, FuseVersion, FuseV1Options: F } = require('@electron/fuses');

module.exports = async function protect({ appOutDir, packager }) {
  const archive = path.join(appOutDir, 'resources/app.asar');
  const executable = path.join(appOutDir, packager.appInfo.productFilename + '.exe');
  const index = asar.extractFile(archive, 'dist/index.html').toString();
  // 构建时即中止不完整或包含授权文件的安装包。
  for (const [, file] of index.matchAll(/\.\/(assets\/[\w.-]+)"/g))
    asar.extractFile(archive, path.normalize('dist/' + file));
  if (asar.listPackage(archive).some(file => /Owner|\.key$|\.private|LevelEditor/i.test(file)))
    throw new Error('正式包中存在私有文件');
  const value = crypto.createHash('sha256').update(asar.getRawHeader(archive).headerString).digest('hex');
  const { NtExecutable, NtExecutableResource, Resource, Data } = await import('resedit');
  const exe = NtExecutable.from(fs.readFileSync(executable));
  const resources = NtExecutableResource.from(exe);
  // 手动写入完整性资源时也要更新真正运行的 EXE，否则任务栏仍会使用 Electron 原图标。
  const icons = Data.IconFile.from(fs.readFileSync(path.join(packager.projectDir,'build/icon.ico')));
  const groups = Resource.IconGroupEntry.fromEntries(resources.entries);
  if (!groups.length) throw new Error('找不到程序图标资源组');
  for (const group of groups) {
    Resource.IconGroupEntry.replaceIconsForResource(resources.entries,group.id,group.lang,icons.icons.map(i=>i.data));
  }
  const bin = new TextEncoder().encode(JSON.stringify([{ file: 'resources\\app.asar', alg: 'sha256', value }]));
  resources.entries.push({ type: 'INTEGRITY', id: 'ELECTRONASAR', lang: 1033, codepage: 0, bin: bin.buffer });
  resources.outputResource(exe);
  fs.writeFileSync(executable, Buffer.from(exe.generate()));
  await flipFuses(executable, {
    version: FuseVersion.V1, [F.RunAsNode]: false, [F.EnableNodeOptionsEnvironmentVariable]: false,
    [F.EnableNodeCliInspectArguments]: false, [F.EnableEmbeddedAsarIntegrityValidation]: true,
    [F.OnlyLoadAppFromAsar]: true
  });
};
