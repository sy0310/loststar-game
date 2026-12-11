const {choose,pressure,weapons}=require("../../../../../prototypes/salvage-survivor-demo/international/crazygames-round2-growth-probe.cjs");

function supportScore(option,g){
  const hull=g.p.hp/g.p.maxhp;
  const missing=1-hull;
  const shield=g.active.shield||0, pod=g.active.repairpod||0, armor=g.passive.armor||0;
  if(option.id==="shield")return shield ? (shield<3 ? 10 : 5) : 24;
  if(option.id==="repairpod")return pod ? (pod<3 ? 12 : 5) : 23;
  if(option.id==="armor")return armor<3 ? 18 : 8;
  if(option.id==="repair")return missing>=.32 ? 28*missing : 0;
  if(option.id==="reserveShield")return missing>=.38&&!g.p.shield ? 10 : 0;
  if(option.kind==="cache")return Math.min(18,option.grants.reduce((total,grant)=>
    total+supportScore(grant,g)*Math.min(grant.level-grant.from,2)*.4,0));
  return 0;
}

function researchPick(kind,g,random,route,{density,hits}) {
  if(kind==="fire")return choose(g,"firepower",random,null);
  if(kind==="recipe")return choose(g,"mixed",random,route);
  const hull=g.p.hp/g.p.maxhp;
  const guns=weapons.filter(id=>g.active[id]).length+Object.keys(g.fused).length;
  let defensive=.76;
  if(kind==="hull")defensive=hull<.4 ? 1.9 : hull<.62 ? 1.32 : hull<.82 ? .7 : .28;
  if(kind==="pressure") {
    defensive=hits>=2&&hull<.82 ? 1.3 : hull<.41 ? 1.25 : density>=8 ? .31 : .69;
  }
  if(guns<2&&hull>.55)defensive*=.55;
  let best=-Infinity, selected=0;
  g.presented.forEach((option,index)=>{
    const value=pressure(option,g)+defensive*supportScore(option,g);
    if(value>best){best=value;selected=index;}
  });
  return selected;
}

function followTriage(g){
  if(g.upgradeSource?.kind!=="boss"||g.p.hp/g.p.maxhp>=.58 ||
      g.presented.some(card=>card.kind==="evo"||card.kind==="fusion"))return -1;
  return g.presented.findIndex(card=>card.id==="repair");
}

module.exports={researchPick,followTriage};
