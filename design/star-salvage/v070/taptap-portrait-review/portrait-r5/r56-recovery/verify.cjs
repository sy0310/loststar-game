const assert=require('node:assert/strict'),pw=require('playwright'),serve=require('./serve.cjs');
const [lang,engine]=process.argv.slice(2);
(async()=>{
 const site=await serve('.'),b=await pw[engine].launch();
 try {
 const p=await b.newPage({viewport:engine==='chromium'?{width:360,height:640}:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>console.error(e.message));
 const url=site.url+lang+'/lostship-star-surge/', fresh=site.url+'new-'+lang+'/lostship-star-surge/';
 const ready=()=>p.waitForFunction(()=>window.SurvivorDemo?.ready());
 const snap=async n=>{await p.waitForTimeout(550);await p.screenshot({path:lang+'-'+engine+'-'+n+'.png'})};
 const read=()=>p.evaluate(async()=>{const s=await SurvivorPersistence.create(),a=(await s.read()).record.active;s.close();return [a.id,a.revision,a.snapshot.game.shots.at(-1).bounces]});
 const fixture=n=>p.evaluate(async n=>{
 const s=await SurvivorPersistence.create(),a=(await s.read()).record.active,snap=structuredClone(a.snapshot),g=snap.game;
 g.time=125;g.active.prism=5;g.passive.refraction=5;g.evolved.prism='kaleidoscope';
 g.shots=[{kind:'crystal',source:'kaleidoscope',bounces:n,x:g.p.x,y:g.p.y,vx:520,vy:0,damage:180,r:7,t:2.2,hit:new Set(),pierce:1}];
 await s.checkpoint(a.id,a.revision,snap);s.close();
 },n);
 await p.goto(url);await ready();await p.tap('#startBtn');await p.waitForFunction(()=>SurvivorDemo.state()?.time>1);
 await p.reload();await ready();await fixture(5);const old=await read();await p.reload();await p.waitForSelector('#saveBar.error');console.log('old',await p.textContent('#saveStatus'),old);await snap('before');
 await p.goto(fresh);await p.waitForFunction(()=>SurvivorDemo.ready()||document.querySelector('#saveBar.error'));await snap('after');console.log('new',await p.textContent('#saveStatus'));await ready();assert.deepEqual(await read(),old);
 for(const value of ['easy','standard','hard']){
 await p.tap('#flightModes [value='+value+']');assert.equal(await p.inputValue('#rc360Difficulty'),value);assert.equal(await p.getAttribute('#flightModes [aria-pressed=true]','value'),value);
 }
 await p.tap('#continueBtn');await p.waitForFunction(()=>SurvivorDemo.state()?.mode==='play' && SurvivorDemo.state().time>125.5);
 console.log('resumed',await p.evaluate(()=>SurvivorDemo.state().rules.rc360Difficulty));await snap('play');
 await p.reload();await ready();await fixture(6);const invalid=await read();await p.reload();await p.waitForSelector('#saveBar.error');await snap('invalid');
 await p.tap('#r5Records');await p.waitForSelector('#r5BoardBack');assert(!await p.isVisible('#saveBar.error'));await p.tap('#r5BoardBack');await p.tap('#dismissSave');assert(!await p.isVisible('#saveBar.error'));await p.tap('#continueBtn');await p.waitForSelector('#saveBar.error');assert.deepEqual(await read(),invalid);
 console.log('invalid protected, return and dismiss OK');
 await p.context().clearCookies();const q=await b.newPage({viewport:{width:360,height:640},hasTouch:true,isMobile:true});await q.goto(fresh);await q.waitForFunction(()=>SurvivorDemo.ready());await q.tap('#flightModes [value=hard]');await q.waitForTimeout(600);await q.screenshot({path:lang+'-'+engine+'-home.png'});await q.tap('#startBtn');await q.waitForFunction(()=>SurvivorDemo.state()?.rules.rc360Difficulty==='hard');console.log('new hard OK');
 }finally{await b.close();site.close()}
})()
