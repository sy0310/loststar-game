const pw=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{for(const [lang,engine,width,height] of [['cn','chromium',390,844],['en','webkit',360,640]]){
const b=await pw[engine].launch(engine==='chromium'?{channel:'chrome'}:{});try{
const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true});p.setDefaultTimeout(12000);p.on('pageerror',e=>console.error(e));await p.goto('http://127.0.0.1:49257/'+lang+'/');const ready=()=>p.waitForFunction(()=>window.SurvivorDemo?.ready());await ready();
await p.tap('#dockBtn');await p.tap('#chooseLaunchBtn');await p.tap('[data-launch-weapon=gravity]');await p.tap('#launchRoute summary');const vid=p.locator('#launchRoute video');await vid.evaluate(v=>v.play());await p.waitForFunction(()=>document.querySelector('#launchRoute video').currentTime>1);await p.screenshot({path:lang+'-preview.png'});console.log(lang,await vid.evaluate(v=>v.currentSrc));
await p.reload();await ready();await p.tap('#startBtn');await p.waitForFunction(()=>SurvivorDemo.state()?.time>1);await p.touchscreen.tap(width*.65,height*.6);await p.waitForFunction(()=>SurvivorDemo.state().mode==='upgrade',null,{timeout:45000});await p.tap('#upgradeList > :first-child');await p.waitForFunction(()=>SurvivorDemo.state().mode==='play');await p.tap('#pauseBtn');await p.tap('#resumeBtn');await p.waitForFunction(()=>SurvivorDemo.state().mode==='play');console.log(lang,'fresh start, upgrade, pause, resume OK');
}finally{await b.close()}
}})()
