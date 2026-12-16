const {chromium}=require('playwright');
const serve=require('../../../taptap-portrait-review/portrait-r5/r56-recovery/serve.cjs');
const fs=require('fs'),assert=require('node:assert/strict');
const [root,dir,id]=process.argv.slice(2);
const mobile=id==='en';
const lowHull=process.env.LOW_HULL==='1';
const sizes=mobile?[[360,640]]:[[1280,720],[800,450],[821,462],[1080,607]];
(async()=>{
 fs.mkdirSync(dir,{recursive:true});
 const site=await serve(root),browser=await chromium.launch();
 const report={id,errors:[],screens:{}};
 try {
  const page=await browser.newPage({viewport:{width:sizes[0][0],height:sizes[0][1]},locale:'en-US',isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(30000);
  page.on('pageerror',e=>report.errors.push(String(e)));
  const ready=()=>page.waitForFunction(()=>window.SurvivorDemo?.ready());
  const capture=async name=>{
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(500);
   await page.screenshot({path:dir+'/'+id+'-'+name+'.png'});
   const row=await page.evaluate(()=>{
    const text=document.body.innerText;
    const comma=text.match(/, [A-Z][a-z]+ [a-z]/g);
    const sc=document.querySelector('#upgrade .rc31-scroll');
    const bounds=sc.getBoundingClientRect();
    const result={text,comma};
    if(sc.clientHeight){
     result.height=[sc.scrollHeight,sc.clientHeight];
     result.cards=[...document.querySelectorAll('#upgradeList .skill')].map(el=>{
      const info=sel=>{
       const e=el.querySelector(sel);if(!e)return null;
       const r=e.getBoundingClientRect();
       return {value:e.innerText,y:[Math.round(r.top),Math.round(r.bottom)],visible:r.width>0&&r.height>0&&r.bottom<=bounds.bottom+1&&r.top>=bounds.top-1};
      };
      return {rank:info('.rank'),key:info('kbd'),bar:info('.rc3-level'),icon:info('.ico'),name:info('h3')};
     });
    }
    return result;
   });
   report.screens[name]=row;
   console.log(name,row.comma,row.height,row.cards?.map(c=>[c.name.value,c.key?.visible,c.rank?.visible]));
   return row;
  };
  await page.goto(site.url+'?lang=en');await ready();
  report.version=await page.evaluate(()=>SurvivorBuild.version);
  report.translations=await page.evaluate(()=>['抵挡伤害，自动恢复护盾','副机锁定更快，伤害提高','增加贯穿，提高武器伤害','直射目标区域，命中范围爆炸','短时吸聚敌群，脉冲粉碎','环绕切割，保护近处空域','连锁电击，扫开成群目标','Combine with 电弧线圈，折射晶核'].map(s=>SurvivorI18n.english(s)));
  await page.click('#startBtn');await page.waitForFunction(()=>SurvivorDemo.state()?.time>1);
  await page.click('#pauseBtn');await page.waitForSelector('#pause:visible');
  await capture('pause');
  await page.reload();await ready();await page.waitForSelector('#continueBtn:visible');await capture('home');
  // A legal level-up saved in an isolated browser. The production renderer chooses
  // the strings and layout; no CSS or script injection into the bundle.
  async function setOffer(ids){
   await page.evaluate(async ({ids,lowHull})=>{
    const db=await SurvivorPersistence.create(),a=(await db.read()).record.active;
    const sn=structuredClone(a.snapshot),g=sn.game;
    g.mode='upgrade';g.level=2;
    if(lowHull)g.p.hp=10;
    g.presented=ids.map(id=>({id,kind:['lens','lock','capacitor'].includes(id)?'passive':'active',level:1}));
    await db.checkpoint(a.id,a.revision,sn);db.close();
   },{ids,lowHull});
   await page.reload();await ready();await page.click('#continueBtn');
   await page.waitForSelector('#upgradeList .skill');
   assert.deepEqual(await page.evaluate(()=>SurvivorDemo.state().presented.map(o=>o.id)),ids);
  }
  await setOffer(['repairpod','shield','missile']);
  for(const [width,height] of sizes){
   await page.setViewportSize({width,height});await capture('upgrade-'+width+'x'+height);
  }
  if(!mobile){
   await page.setViewportSize({width:800,height:450});
   await page.keyboard.press(lowHull?'3':'1');
  }else await page.tap('#upgradeList .skill:first-child');
  await page.waitForFunction(id=>SurvivorDemo.state()?.active[id]===1,lowHull&&!mobile?'missile':'repairpod');
  report.picked=true;
  const {home,pause}=report.screens;
  assert(home.text.includes('Bank last run · Start a new run'));
  assert(pause.text.includes('Standard voyage')&&!/Standard voyage\s*·\s*Standard/i.test(pause.text));
  assert(/parts/i.test(pause.text));
  assert.deepEqual(report.errors,[]);
  for(const [key,row] of Object.entries(report.screens)){
   assert.equal(row.comma,null);
   assert(!/\bscrap\b|Collect last run|Hull restored per second/i.test(row.text));
   if(!key.startsWith('upgrade'))continue;
   assert.equal(row.text.match(/Repairs \d+\.\d{2} hull\/sec/g)?.length,1);
   assert.equal(row.text.match(/hull\/sec/gi)?.length,1);
   if(!mobile){
    assert(row.height[0]<=row.height[1],key+' '+row.height);
    assert.equal(row.cards.length,3);
    row.cards.forEach((c,i)=>assert(c.rank.visible&&c.bar.visible&&c.key.visible&&c.key.value===String(i+1)));
   }
  }
  assert(report.translations.every(t=>!/, [A-Z][a-z]+ [a-z]/.test(t)));
  assert.equal(report.translations.at(-1),'Combine with Arc Coil, Refraction Core');
  report.pass=true;
 }finally{
  fs.writeFileSync(dir+'/'+id+'.json',JSON.stringify(report,null,2)+'\n');
  await browser.close();site.close();
 }
})();
