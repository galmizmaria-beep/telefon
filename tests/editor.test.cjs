const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/editor.js'),'utf8');

// Run the actual editor handlers with controlled storage/worker dependencies.
function editorFunction(name,next,dependencies){
 const start=source.indexOf('async function '+name+'(');
 const end=source.indexOf('\n'+next,start);
 assert.ok(start>=0&&end>start);
 const context=vm.createContext(dependencies);
 vm.runInContext(source.slice(start,end),context);
 return context;
}

test('saving a project persists its new saved status in the browser draft',async()=>{
 let storedSignature='',downloaded=false;
 const context=editorFunction('saveProject',"$('#save')",{
  project:{name:'Project'},finishGroup(){},clone:structuredClone,
  signature:()=> 'current',operation:async()=>new Blob(['zip']),
  download(){downloaded=true;},filename:()=> 'project.phonegame',
  savedSignature:'old',async saveDraft(){storedSignature=context.savedSignature;},
  $:()=>({}),closeModal(){},status(){},toast(){},Date
 });
 assert.equal(await context.saveProject(),true);
 assert.equal(downloaded,true);
 assert.equal(storedSignature,'current');
});

test('cancelling a file operation before fallback prevents archive processing',async()=>{
 let processed=0;
 const context=editorFunction('operation','async function saveProject',{
  modal(){},$(){return {};},closeModal(){},working:null,
  Worker:class {constructor(){throw Error('Worker unavailable');}},
  setTimeout,PhoneArchive:{save(){processed++;return new Blob(['zip']);}}
 });
 const operation=context.operation('save',{});
 context.working.cancel();
 await assert.rejects(operation,/Операция отменена/);
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(processed,0);
 assert.equal(context.working,null);
});

test('undo in an open dialog does not change the project',()=>{
 let handler,undos=0,prevented=0;
 const start=source.indexOf("document.addEventListener('keydown'");
 const end=source.indexOf('\n',start);
 const dialog={open:true};
 vm.runInNewContext(source.slice(start,end),{
  document:{addEventListener(name,fn){handler=fn;}},
  $:()=>dialog,undo(){undos++;}
 });
 const event={ctrlKey:true,key:'z',target:{isContentEditable:false},preventDefault(){prevented++;}};
 handler(event);
 assert.equal(undos,0);
 assert.equal(prevented,0);
 dialog.open=false;
 handler(event);
 assert.equal(undos,1);
 assert.equal(prevented,1);
});

require('../src/model.js');
test('a completed wrong answer cannot be changed through a session or keyboard',()=>{
 const p=PhoneModel.demo(),s=new PhoneModel.Session(p),t=p.heroes[0].tasks[0];
 s.set(t,['wrong']);
 s.submit(t);
 assert.equal(s.done[t.id],false);
 s.set(t,t.correct);
 assert.deepEqual(s.answer(t),['wrong']);
 assert.equal(s.score,0);
});
