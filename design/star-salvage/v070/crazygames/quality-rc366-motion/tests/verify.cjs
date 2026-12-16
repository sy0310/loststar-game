const assert=require('node:assert/strict'),pw=require('playwright'),serve=require('../../../taptap-portrait-review/portrait-r5/r56-recovery/serve.cjs');
const [lang,engine='chromium']=process.argv.slice(2);
(async()=>{
 const site=await serve('.'),b=await pw[engine].launch();
 try {
 const p=await b.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 p.on('pageerror',error=>errors.push(error.message));
 p.setDefaultTimeout(24000);
 const url=site.url+'old/',fresh=site.url+lang+'/';
 await p.route('https://sdk.crazygames.com/**',route=>route.fulfill({contentType:'text/javascript',body:`
   window.events=[];
   window.CrazyGames={SDK:{init:async()=>{},environment:'test',game:{
     settings:{muteAudio:false},addSettingsChangeListener(){},
     gameplayStart(){events.push('start')},gameplayStop(){events.push('stop')}
   }}};
 `}));
 const ready=()=>p.waitForFunction(()=>window.SurvivorDemo?.ready());
 const snap=async n=>{await p.waitForTimeout(550);await p.screenshot({path:lang+'-'+engine+'-'+n+'.png'})};
 const read=()=>p.evaluate(async()=>{const s=await SurvivorPersistence.create(),a=(await s.read()).record.active;s.close();return [a.id,a.revision,a.snapshot.game.shots.at(-1).bounces]});
 const fixture=n=>p.evaluate(async n=>{
 const s=await SurvivorPersistence.create(),a=(await s.read()).record.active,snap=structuredClone(a.snapshot),g=snap.game;
 g.time=125;g.active.prism=5;g.passive.refraction=5;g.evolved.prism='kaleidoscope';
 g.shots=[{kind:'crystal',source:'kaleidoscope',bounces:n,x:g.p.x,y:g.p.y,vx:520,vy:0,damage:180,r:7,t:2.2,hit:new Set(),pierce:1}];
 await s.checkpoint(a.id,a.revision,snap);s.close();
 },n);
 await p.goto(url);await ready();await p.click('#startBtn');await p.waitForFunction(()=>SurvivorDemo.state()?.time>1);
 await p.reload();await ready();await fixture(5);const old=await read();await p.reload();await p.waitForSelector('#saveBar.error');console.log('old',await p.textContent('#saveStatus'),old);await snap('before');
 await p.goto(fresh);await p.waitForFunction(()=>SurvivorDemo.ready()||document.querySelector('#saveBar.error'));await snap('after');console.log('new',await p.textContent('#saveStatus'));await ready();assert.deepEqual(await read(),old);
 for(const value of ['easy','standard','hard']){
 await p.selectOption('#rc360Difficulty',value);
 assert.equal(await p.inputValue('#rc360Difficulty'),value);
 }
 await p.click('#continueBtn');await p.waitForFunction(()=>SurvivorDemo.state()?.mode==='play' && SurvivorDemo.state().time>125.5);
 assert.equal(await p.evaluate(()=>SurvivorDemo.state().rules.rc360Difficulty),'standard');
 await p.click('#pauseBtn');await p.waitForFunction(()=>SurvivorDemo.state().mode==='pause');
 await p.click('#resumeBtn');await p.waitForFunction(()=>SurvivorDemo.state().mode==='play');
 if(lang==='sdk'){
   await p.waitForFunction(()=>window.events?.length>=3);
   assert.deepEqual(await p.evaluate(()=>window.events),['start','stop','start']);
 }else assert.equal(await p.evaluate(()=>typeof window.LostshipCrazyGames),'undefined');
 console.log('resume and SDK checks OK');await snap('play');
 await p.reload();await ready();await fixture(6);const invalid=await read();await p.reload();await p.waitForSelector('#saveBar.error');await snap('invalid');
 await p.click('#r5Records');await p.waitForSelector('#r5BoardBack');assert(!await p.isVisible('#saveBar.error'));await p.click('#r5BoardBack');await p.click('#dismissSave');assert(!await p.isVisible('#saveBar.error'));await p.click('#continueBtn');await p.waitForSelector('#saveBar.error');assert.deepEqual(await read(),invalid);
 console.log('invalid protected, return and dismiss OK');
 const q=await b.newPage({viewport:{width:854,height:480}});
 await q.route('https://sdk.crazygames.com/**',route=>route.abort());
 await q.goto(fresh);await q.waitForFunction(()=>SurvivorDemo.ready());
 await q.selectOption('#rc360Difficulty','hard');await q.click('#startBtn');
 await q.waitForFunction(()=>SurvivorDemo.state()?.rules.rc360Difficulty==='hard' && SurvivorDemo.state().time>1);
 assert.deepEqual(errors,[]);
 console.log('hard mode without SDK service OK');
 }finally{await b.close();site.close()}
})()
