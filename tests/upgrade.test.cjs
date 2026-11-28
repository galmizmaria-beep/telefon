const {test}=require('node:test'),assert=require('node:assert/strict');require('../src/model.js');require('../src/archive.js');global.katex=require('../vendor/katex/katex.min.js');require('../src/math.js');require('../src/embed.js');
test('old schema migrates while preserving task IDs and all media',()=>{const p=PhoneModel.demo();p.schemaVersion=1;delete p.design.screenBackground;delete p.design.screenFit;for(const k of ['win','complete','lose'])delete p.screens[k+'Image'];const migrated=PhoneModel.assertSchema(p);assert.equal(p.schemaVersion,1);assert.equal(migrated.schemaVersion,2);assert.deepEqual(migrated.assets,p.assets);assert.equal(migrated.heroes[0].tasks[0].id,p.heroes[0].tasks[0].id);assert.equal(migrated.design.screenBackground,null);});
test('single language changes keyboard and locale of current and future answers',()=>{const p=PhoneModel.demo();PhoneModel.setLanguage(p,'tr');assert.deepEqual(p.language.layouts,['tr','num','math']);assert.equal(p.language.initial,'tr');assert.ok(p.heroes.every(h=>h.tasks.every(t=>t.locale==='tr'&&t.layout==='')));const t=p.heroes[0].tasks[2];t.answers=['I'];t.locale='ru';const s=new PhoneModel.Session(p);s.set(t,'ı');assert.equal(s.submit(t).correct,true);});
test('result/phone GIFs survive ZIP and active export',async()=>{const p=PhoneModel.demo();p.assets.gif={name:'animated.gif',type:'image/gif',data:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'};p.heroes[0].avatar='gif';p.screens.winImage='gif';p.screens.loseImage='gif';p.design.screenBackground='gif';assert.deepEqual(PhoneModel.validate(p),[]);PhoneModel.assertSchema(p);const q=await PhoneArchive.load(await PhoneArchive.save(p).arrayBuffer());assert.deepEqual(q,p);assert.ok(PhoneModel.exportCopy(p).assets.gif);});
test('LaTeX renders fractions roots systems and escapes non-math HTML',()=>{const html=PhoneMath.render(String.raw`<img onerror=alert(1)> $\frac{a}{b}$ $$\begin{cases}x+y=5\\x-y=1\end{cases}$$ $\sqrt[3]{x}$`);assert.match(html,/<mfrac>/);assert.match(html,/<mtable/);assert.match(html,/<mroot>/);assert.ok(!html.includes('<img'));assert.ok(!html.includes('pg-math-error'));const unsafe=PhoneMath.render(String.raw`$\href{javascript:alert(1)}{X}$`);assert.ok(!unsafe.includes('href="javascript:'));});
test('compressed Genially code preserves the exact project and reduces size',async()=>{const p=PhoneModel.demo(),raw=await PhoneEmbed.encode(p,false),zip=await PhoneEmbed.encode(p,true);assert.ok(zip.length<raw.length);assert.deepEqual(await PhoneEmbed.decode('#'+zip),PhoneModel.exportCopy(p));assert.deepEqual(await PhoneEmbed.decode(raw),PhoneModel.exportCopy(p));await assert.rejects(()=>PhoneEmbed.decode('pg2z.broken'));await assert.rejects(()=>PhoneEmbed.decode('javascript:alert(1)'));});

test('older projects receive result sizes and hangup colors without mutating the original',()=>{
 const p=PhoneModel.demo();
 delete p.design.hangupColor;delete p.design.hangupTextColor;delete p.design.hangupArrowHover;p.design.hover='#123abc';
 for(const k of ['win','complete','lose'])delete p.screens[k+'Size'];
 const q=PhoneModel.assertSchema(p);
 assert.equal(q.design.hangupColor,'#fae6e5');
 assert.equal(q.design.hangupTextColor,'#8b272c');
 assert.equal(q.design.hangupArrowHover,'#123abc');
 for(const k of ['win','complete','lose'])assert.equal(q.screens[k+'Size'],30);
 assert.equal(p.design.hangupColor,undefined);
 assert.equal(p.screens.winSize,undefined);
});
test('custom result sizes and hangup colors persist through project archives and reject invalid values',async()=>{
 const p=PhoneModel.demo();
 Object.assign(p.screens,{winSize:12,completeSize:42,loseSize:60});
 Object.assign(p.design,{hangupColor:'#123456',hangupTextColor:'#fedcba',hangupArrowHover:'#abcdef'});
 const q=await PhoneArchive.load(await PhoneArchive.save(p).arrayBuffer());
 assert.deepEqual(q,p);
 assert.equal(PhoneModel.exportCopy(q).screens.completeSize,42);
 for(const value of [11,61,'30',null]){
  const invalid=PhoneModel.clone(p);invalid.screens.winSize=value;
  assert.throws(()=>PhoneModel.assertSchema(invalid));
 }
 for(const key of ['hangupColor','hangupTextColor','hangupArrowHover']){
  const invalid=PhoneModel.clone(p);invalid.design[key]='red;display:none';
  assert.throws(()=>PhoneModel.assertSchema(invalid));
 }
});

test('standalone export bundle uses the same player and styles as the editor',()=>{
 const fs=require('node:fs');require('../src/export-sources.js');
 for(const [key,file] of [['model','model.js'],['game','game.js'],['css','game.css']]){
  assert.equal(PhoneExportSources[key],fs.readFileSync('src/'+file,'utf8'),'Rebuild export sources: '+file);
 }
});
