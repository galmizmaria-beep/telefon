const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
require('../src/model.js');
require('../src/archive.js');
require('../src/editor-assets.js');

test('cleanup keeps every reference, including disabled heroes, tasks and sounds',async()=>{
 const p=PhoneModel.demo();
 const asset={name:'picture.gif',type:'image/gif',data:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'};
 const add=id=>{p.assets[id]={...asset};return id;};
 p.design.background=add('scene');p.design.screenBackground=add('screen');
 for(const k of ['win','complete','lose'])p.screens[k+'Image']=add(k);
 for(const k of ['startAvatar','startGif','phoneAvatar','phoneGif'])p.screens[k]=add(k);
 for(const k of ['ring','correct','wrong']){
  p.assets[k]={...p.assets['demo-signal']};p.sounds[k+'Asset']=k;p.sounds[k]=false;
 }
 p.heroes[0].avatar=add('avatar');
 p.heroes[1].enabled=false;
 p.heroes[1].avatar=add('disabled-avatar');
 p.heroes[0].tasks[0].enabled=false;
 p.heroes[0].tasks[0].image=add('disabled-image');
 p.heroes[0].tasks[0].audio='demo-signal';
 add('unused');
 const before=structuredClone(p);
 assert.deepEqual(PhoneEditorAssets.unused(p).map(f=>f.id),['unused']);
 assert.deepEqual(p,before,'inspection must not change a project');
 const removed=PhoneEditorAssets.clean(p);
 assert.equal(removed[0].bytes,PhoneArchive.fromData(asset.data).length);
 delete before.assets.unused;
 assert.deepEqual(p,before,'only the unreferenced asset may change');
 assert.deepEqual(PhoneEditorAssets.clean(p),[]);
 assert.deepEqual(await PhoneArchive.load(await PhoneArchive.save(p).arrayBuffer()),p);
});

test('cleanup is explicit, can be cancelled, and uses normal undo/redo history',()=>{
 const source=fs.readFileSync(require.resolve('../src/editor.js'),'utf8');
 const project=PhoneModel.demo();
 project.assets.unused={...project.assets['demo-signal']};
 const before=structuredClone(project),buttons=new Map();
 const context=vm.createContext({
  project,PhoneEditorAssets,clone:structuredClone,past:[],future:[],typing:null,
  $:id=>{if(!buttons.has(id))buttons.set(id,{});return buttons.get(id);},
  modal(){},toast(){},size:n=>String(n),closeModal(){},changed(){},ensureSelection(){}
 });
 for(const name of ['remember','finishGroup','mutate','undo']){
  const line=source.split('\n').find(line=>line.startsWith('function '+name+'('));
  vm.runInContext(line,context);
 }
 const start=source.indexOf('function cleanupAssets(');
 const end=source.indexOf("\n$('#cleanup-assets')",start);
 vm.runInContext(source.slice(start,end),context);
 context.cleanupAssets();
 assert.deepEqual(context.project,before);
 buttons.get('#cancel-cleanup').onclick();
 assert.deepEqual(context.project,before);
 context.cleanupAssets();
 buttons.get('#confirm-cleanup').onclick();
 assert.equal(context.project.assets.unused,undefined);
 assert.equal(context.past.length,1);
 context.undo();
 assert.deepEqual(context.project,before);
 context.undo(true);
 assert.equal(context.project.assets.unused,undefined);
});

test('1000 active contacts survive validation and project save/load',async()=>{
 const p=PhoneModel.project();
 for(let i=0;i<1000;i++){
  const h=PhoneModel.hero('Контакт '+(i+1));h.tasks.push(PhoneModel.task('text'));p.heroes.push(h);
 }
 assert.equal(PhoneModel.available(p).length,1000);
 assert.deepEqual(PhoneModel.validate(p),[]);
 PhoneModel.assertSchema(p);
 const loaded=await PhoneArchive.load(await PhoneArchive.save(p).arrayBuffer());
 assert.deepEqual(loaded,p);
});

test('existing demo project loads without cleanup or content changes',async()=>{
 const bytes=fs.readFileSync(require.resolve('../examples/demo.phonegame'));
 const p=await PhoneArchive.load(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 const before=structuredClone(p);
 PhoneEditorAssets.unused(p);
 assert.deepEqual(p,before);
 assert.deepEqual(await PhoneArchive.load(await PhoneArchive.save(p).arrayBuffer()),before);
});
