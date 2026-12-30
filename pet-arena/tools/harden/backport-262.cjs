/** 用本项目已发布的 2.6.1 资源制作维护包，避免带入 2.8 的背包、奖励或战绩逻辑。 */
const fs=require('node:fs');
const path=require('node:path');
const asar=require('@electron/asar');
const {build,Platform,Arch}=require('electron-builder');
const root=path.resolve(__dirname,'../..');
const config=require('../../package.json').build;
const original=path.join(root,'release/v2.6.1/win-unpacked/resources/app.asar');
const target=fs.mkdtempSync(path.join(root,'.tmp/build-262-'));
const version='2.6.2';

/** 限定来源与版本，只对本仓库这一版打包产物的存档入口接入同一个等待函数。 */
async function backport(){
  asar.extractAll(original,target);
  const entry=path.join(target,'electron/main.cjs');
  const main=fs.readFileSync(entry,'utf8');
  const registration='u("save:save",Vr)';
  const manifest=require(path.join(target,'package.json'));
  if(manifest.version!=='2.6.1'||main.split(registration).length!==2)
    throw Error('旧版入口未匹配，停止构建');
  fs.copyFileSync(path.join(root,'electron/save-clock.cjs'),path.join(target,'electron/save-clock.cjs'));
  fs.writeFileSync(entry,main.replace(registration,'u("save:save",require("./save-clock.cjs").withSaveClock(Vr))')
    .replaceAll('2.6.1',version));
  // 页面角标与广播保持一致，原目录与原发行包均不改动。
  const assets=path.join(target,'dist/assets');
  for(const f of fs.readdirSync(assets).filter(f=>f.endsWith('.js'))){
    const file=path.join(assets,f);
    fs.writeFileSync(file,fs.readFileSync(file,'utf8').replaceAll('"2.6.1"','"'+version+'"'));
  }
  fs.writeFileSync(path.join(target,'package.json'),JSON.stringify({...manifest,version}));
  fs.mkdirSync(path.join(target,'build'),{recursive:true});
  fs.copyFileSync(path.join(root,config.win.icon),path.join(target,config.win.icon));
  // 重新生成安装包、窗口图标和完整性资源，沿用正式版加固设置。
  await build({projectDir:target,targets:Platform.WINDOWS.createTarget(['portable'],Arch.x64),
    config:{appId:config.appId,productName:config.productName,win:config.win,portable:config.portable,
      electronVersion:require('electron/package.json').version,asar:true,compression:'normal',
      directories:{output:path.join(root,'release/v'+version)},files:['electron/**/*','dist/**/*','package.json'],
      afterPack:require('./after.cjs')}});
}

backport().catch(err=>{console.error(err);process.exitCode=1;});
