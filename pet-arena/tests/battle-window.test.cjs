/** 不创建窗口，记录主进程发送给 Electron 的坐标及尺寸。 */
const { test }=require('node:test');
const assert=require('node:assert/strict');
const { normal,panel,minimum,fit,change }=require('../electron/battle-window.cjs');
const screen={x:0,y:0,width:1920,height:1080};

/** 模拟窗口只维护几何信息，便于检查手动拖动后的非标准尺寸。 */
function mock(bounds){
  return {getBounds:()=>bounds,setBounds:v=>{bounds=v;}};
}

test('缩放四档至最小值，中心点不漂移，点击还原恢复标准尺寸',()=>{
  const win=mock({...normal,x:510,y:230});
  for(const [width,height] of [[750,517],[600,413],[450,310],[320,220]]){
    assert.ok(change(win,screen,'smaller'));
    const rect=win.getBounds();
    assert.deepEqual([rect.width,rect.height],[width,height]);
    assert.ok(Math.abs(rect.y+rect.height/2-540)<=1);
    assert.equal(rect.x+rect.width/2,960);
  }
  assert.equal(change(win,screen,'smaller'),false);
  assert.ok(change(win,screen,'larger'));
  assert.equal(win.getBounds().width,450);
  assert.ok(change(win,screen,'reset'));
  assert.equal(win.getBounds().height,620);
  assert.equal(win.getBounds().width,900);
});

test('控制面板独立档位，最小尺寸与对战一致，重置仍回到 840×620',()=>{
  const win=mock({...panel,x:40,y:40});
  // 先手动拖至旧版下限，再验证能继续缩小和还原。
  win.setBounds({width:610,height:490,x:40,y:40});
  for(const [width,height] of [[560,413],[420,310],[320,220]]){
    assert.ok(change(win,screen,'smaller',panel));
    assert.equal(win.getBounds().width,width);
    assert.equal(win.getBounds().height,height);
  }
  assert.equal(change(win,screen,'smaller',panel),false);
  assert.ok(change(win,screen,'larger',panel));
  assert.equal(win.getBounds().width,420);
  assert.ok(change(win,screen,'reset',panel));
  assert.equal(win.getBounds().width,840);
  assert.equal(win.getBounds().height,620);
});

test('窄高、矮宽窗口按同向变化，拒绝直接传坐标及未知指令',()=>{
  for(const [width,height] of [[333,590],[718,240],[640,423],[920,500]]){
    for(const direction of ['smaller','larger']){
      const win=mock({width,height,x:0,y:0});
      assert.ok(change(win,screen,direction));
      const r=win.getBounds();
      assert.ok(direction==='smaller'?r.width<=width&&r.height<=height:r.width>=width&&r.height>=height);
      assert.ok(r.width>=minimum.width&&r.height>=minimum.height);
    }
  }
  const win=mock({x:0,y:0,...normal});
  for(const invalid of [null,1,'zoom',{width:1,height:1}]){
    assert.equal(change(win,screen,invalid),false);
    assert.deepEqual(win.getBounds(),{x:0,y:0,...normal});
  }
});

test('左侧副屏和较小工作区中不超出屏幕，保留缩放控制区',()=>{
  const area={x:-800,y:-30,width:800,height:560};
  const win=mock({x:-332,y:303,...minimum});
  assert.ok(change(win,area,'reset'));
  assert.deepEqual(win.getBounds(),area);
  assert.deepEqual(fit(minimum,area,-2000,1500),{x:-800,y:310,...minimum});
});
