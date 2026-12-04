/* UI reads the current run, existing receipts and the runtime recipes. */
(function (root) {
  "use strict";
  const $ = id => document.getElementById(id);
  const bilingual = (zh,en) => '<span data-i18n-skip><span class="r2-zh" lang="zh-CN">' + zh +
    '</span><span class="r2-en" lang="en">' + en + '</span></span>';
  const icon = (id,size=32) => {
    if (!root.SurvivorRC3Icons.has(id)) return null;
    const grid = size <= 32 ? 32 : 64;
    return '<img class="rc3-icon" src="./assets/rc3/'+id+'-'+grid+'.png" alt="" width="'+size+
      '" height="'+size+'" decoding="async" draggable="false">';
  };
  const slot = '<span class="rc3-slot rc3-unknown" aria-hidden="true"></span>';
  const label = (data,id) => data.names[id] || data.upgrades[id]?.[0] || id;
  const blank = () => '<span class="rc3-recipe" data-state="unknown">'+slot+'</span>';
  const glyph = (data,id,rank) => {
    const title=label(data,id)+(rank ? " Lv "+rank : "");
    return '<span class="rc3-slot" role="img" title="'+title+'" aria-label="'+title+'">'+
      icon(id,24)+(rank ? '<small>'+rank+'</small>' : '')+'</span>';
  };
  const wire = () => '<span class="rc3-wire" aria-hidden="true"></span>';
  function recipe(id,data,offer=false) {
    const {evo,fusion,known,game,maxActive,maxPassive} = data;
    const basic = evo.find(trio=>trio.includes(id));
    const evolved = base => evo.find(([id])=>id===base)[2];
    const final = fusion.find(([a,b,result])=>result===id || evolved(a)===id || evolved(b)===id);
    if (!basic && final && (known[final[2]] || (offer && final[2]===id))) {
      const [a,b,result]=final;
      return '<span class="rc3-recipe" data-state="'+(offer ? 'offer' : 'known')+'">'+
        glyph(data,evolved(a))+wire()+glyph(data,evolved(b))+wire()+glyph(data,result)+'</span>';
    }
    if (!basic) return "";
    const [weapon,part,result]=basic;
    const a=game?.active[weapon] || 0, b=game?.passive[part] || 0;
    if (known[result] || (offer && id===result)) {
      const state=offer && id===result ? 'offer' : 'known';
      return '<span class="rc3-recipe" data-state="'+state+'">'+glyph(data,weapon,game && !offer ? String(a) : maxActive)+
        wire()+glyph(data,part,game && !offer ? String(b) : maxPassive)+wire()+glyph(data,result)+
        (final && !known[final[2]] && id===result ? wire()+slot : '')+'</span>';
    }
    if (!a || !b) return blank();
    const state=a>=maxActive && b>=maxPassive ? 'ready' : 'resonance';
    return '<span class="rc3-recipe" data-state="'+state+'">'+glyph(data,weapon,a)+wire()+
      glyph(data,part,b)+wire()+slot+'</span>';
  }
  function ranks(from,to,cap) {
    return '<span class="rc3-level" aria-hidden="true">'+Array.from({length:cap},(_,i)=>
      '<i data-rank="'+(i<from ? "held" : i<to ? "next" : "open")+'"></i>').join('')+'</span>';
  }
  function cards(list,data) {
    for (const card of Array.from(list.querySelectorAll('[data-pick]'))) {
      const option=data.game.presented[Number(card.dataset.pick)];
      if (!option) continue;
      const {id,kind,level}=option;
      card.querySelectorAll('.tag:empty,.r2-card-recommendation,.cg-recipe-pick,.cg-fire-pick').forEach(node=>node.remove());
      delete card.dataset.recommended;
      if (kind==='r5Growth') card.dataset.special=id.startsWith('r5Tune-') ? 'fusion' : 'utility';
      const type=card.querySelector('.type-label');
      if (type && kind==='evo') type.innerHTML=bilingual("进化武装","Evolved armament");
      if (type && kind==='fusion') type.innerHTML=bilingual("终极融合","Fusion");
      if (type && kind==='active') type.innerHTML=bilingual("主动武装","Active armament");
      if (type && kind==='passive') type.innerHTML=bilingual("支援配件","Support module");
      if (kind==='active' || kind==='passive' || kind==='r5Growth') {
        const {game}=data;
        const from=kind==='active' ? game.active[id] || 0 :
          kind==='passive' ? game.passive[id] || 0 : game.r5.upgrades[id] || 0;
        const cap=kind==='active' ? data.maxActive : kind==='passive' ? data.maxPassive : 5;
        card.insertAdjacentHTML('beforeend',ranks(from,level,cap));
      }
      if (["active","passive","evo","fusion"].includes(kind))
        card.insertAdjacentHTML("beforeend",recipe(id,data,kind==="evo" || kind==="fusion"));
    }
  }
  function strip(items,data) {
    if (!items.length) return '<span class="rc3-empty">—</span>';
    return items.map(([id,rank])=>glyph(data,id,rank)).join('');
  }
  function weapon(list,name,detail,data) {
    list.innerHTML=list.armaments.map(([id,rank])=>
      '<button class="rc3-slot" type="button" aria-label="'+label(data,id)+(rank ? ' Lv '+rank:'')+'" title="'+label(data,id)+'">'+
      icon(id,32)+(rank ? '<small>'+rank+'</small>' : '')+'</button>').join('');
    Array.from(list.querySelectorAll('button')).forEach((button,i)=>{
      const [id,rank]=list.armaments[i];
      const show=()=>{
        name.textContent=label(data,id)+(rank ? ' · Lv '+rank : '');
        detail.innerHTML='<p>'+(data.descriptions[id] || data.upgrades[id]?.[2] || '')+'</p>'+recipe(id,data);
      };
      button.onclick=show; button.onfocus=show; button.onmouseenter=show;
    });
  }
  function loadout(data,record=data.game) {
    const active=Object.entries(record.active).map(([id,n])=>[record.evolved[id] || id,n]);
    return [active.concat(Object.keys(record.fused).map(id=>[id,0])),Object.entries(record.passive),
      Object.entries(record.upgrades || record.r5?.upgrades || {})];
  }
  function pause(data) {
    const {game,fmt,best}=data;
    const status=$('rc3PauseStats');
    const motion=$('rc3Motion');
    motion.checked=document.body.classList.contains("rc3-still");
    motion.onchange=()=>{
      document.body.classList.toggle("rc3-still",motion.checked);
      try { localStorage.setItem("lostship.rc3.motion",motion.checked ? "reduce" : "auto"); } catch {}
    };
    const shieldInstalled=game.active.shield || game.fused.ionbastion;
    const number=(zh,en,n)=>'<div><dt>'+bilingual(zh,en)+'</dt><dd>'+n+'</dd></div>';
    $('rc3PausePhase').innerHTML=game.r5?.phase==="endless" ? bilingual("无尽航行","Endless voyage") : bilingual("标准航行","Standard voyage");
    status.innerHTML=[
      number("航行时间","Flight time",fmt(game.time)),number("等级","Level",game.level),
      number("击落","Kills",game.kills),number("船体","Hull",Math.ceil(game.p.hp)+'/'+game.p.maxhp),
      number("护盾","Shield",game.p.shield ? bilingual("就绪","Charged") : shieldInstalled ? bilingual("充能","Recharging") : "—"),
      number("零件","Scrap",game.credits),number("击败首领","Bosses",game.metrics.killed.boss || 0),
      number("个人最佳","Personal best",best ? fmt(best.time) : "—")].join('');
    const [active,passive,upgrade]=loadout(data);
    const name=$('rc3PauseName'), detail=$('rc3PauseDetail');
    name.innerHTML=bilingual("检查已装载武装","Inspect installed equipment");
    detail.replaceChildren();
    for (const [id,list] of [["rc3PauseActive",active],["rc3PausePassive",passive],["rc3PauseUpgrades",upgrade]]) {
      const dom=$(id);
      dom.armaments=list;
      weapon(dom,name,detail,data);
    }
  }
  const attackPreview = (id,kind,data) => {
    const path=kind==='fusion' ? './assets/r3-preview/'+id+'-fusion.mp4' : './assets/rc3/preview/'+id+'.mp4';
    return '<details class="rc3-preview"><summary>'+bilingual("实战预览","Attack preview")+
      '</summary><video controls muted playsinline preload="none" aria-label="'+label(data,id)+'" src="'+path+'"></video></details>';
  };
  function archive(data) {
    const render=(ids,kind)=>ids.map(id=>{
      const item=data.known[id];
      if ((kind==='evo' || kind==='fusion') && !item)
        return '<li class="rc3-vault rc3-unknown"><span class="rc3-socket" aria-hidden="true"></span></li>';
      const top=kind==='evo' || kind==='fusion';
      const spec=data.upgrades[id];
      const best=data.records.filter(row=>row.fusions?.includes(id) || row.evolutions?.includes(id))
        .reduce((n,row)=>Math.max(n,row.time),0);
      return '<li class="rc3-vault">'+icon(id,64)+'<div><strong>'+label(data,id)+'</strong><p>'+
        (data.descriptions[id] || (spec ? bilingual(spec[2],spec[3]) : ''))+'</p>'+
        (top ? '<p>'+bilingual("首获","First obtained")+' '+(item.time===null ? '—' : data.fmt(item.time))+
          (best ? ' · '+bilingual("个人最佳","Personal best")+' '+data.fmt(best) : '')+'</p>' : '')+
        recipe(id,data)+(top ? attackPreview(id,kind,data) : '')+'</div></li>';
    }).join('');
    $('rc3ArchiveArms').innerHTML=render(data.activeIds,'active');
    $('rc3ArchiveParts').innerHTML=render(data.passiveIds,'passive');
    $('r3Evolutions').innerHTML=render(data.evo.map(row=>row[2]),'evo');
    $('r3Fusions').innerHTML=render(data.fusion.map(row=>row[2]),'fusion');
    $('rc3ArchiveEndless').innerHTML=render(Object.keys(data.upgrades),'upgrade');
    const tabs=Array.from($('rc3ArchiveTabs').querySelectorAll('[data-pane]'));
    for (const tab of tabs) tab.onclick=()=>{
      for (const choice of tabs) {
        const on=choice===tab;
        choice.setAttribute('aria-pressed',String(on));
        const pane=$(choice.dataset.pane);
        pane.hidden=!on;
        if (!on) for (const video of pane.querySelectorAll('video')) video.pause();
      }
    };
    tabs.find(tab=>tab.getAttribute('aria-pressed')==='true')?.click();
  }
  function starterPreview(id,data) {
    return '<details class="rc3-preview"><summary>'+bilingual("实际起始攻击","Starter attack")+
      '</summary><video controls muted playsinline preload="none" aria-label="'+label(data,id)+
      '" src="./assets/rc3/preview/starter-'+id+'.mp4"></video></details>';
  }
  function stopPreviews() {
    for (const video of document.querySelectorAll('#r3Archive video, #r3CardPreviews video, #launchPicker video')) {
      if (!video.paused) video.pause();
    }
    const reveal=$('rc3Discovery');
    if (reveal && !reveal.hidden) {
      clearTimeout(revealTimer);
      reveal.hidden=true;
    }
  }
  let revealTimer;
  function discovery(id,data) {
    const element=$('rc3Discovery');
    element.innerHTML=icon(id,64)+'<span><small>'+bilingual("武装图鉴新发现","New archive discovery")+
      '</small><strong>'+label(data,id)+'</strong></span>';
    element.hidden=false;
    clearTimeout(revealTimer);
    revealTimer=setTimeout(()=>element.hidden=true,1500);
  }
  function gate(data) {
    const [weapons,,]=loadout(data,data.game.r5.standard);
    $('r5GateBuild').innerHTML=strip(weapons,data);
    const next=newDiscoveries(data, data.runId);
    $('rc3GateDiscoveries').innerHTML=next;
    $('rc3GateHull').innerHTML=bilingual("船体","Hull")+' '+Math.ceil(data.game.p.hp)+' / '+data.game.p.maxhp;
    $('r5GateNumbers').innerHTML='<strong>'+data.fmt(data.game.time)+'</strong><span>'+
      bilingual("击落","Kills")+' '+data.game.kills+'</span><span>'+bilingual("零件","Scrap")+' '+data.game.credits+'</span>';
  }
  function newDiscoveries(data,runId) {
    const items=Object.entries(data.known).filter(([,item])=>item.runId===runId).map(([id])=>[id,0]);
    return items.length ? '<strong>'+bilingual("本局新发现","Discoveries this voyage")+'</strong><span>'+strip(items,data)+'</span>' : '';
  }
  function result(summary,data,best) {
    const row=$('r2ResultRoute');
    row.hidden=false;
    row.innerHTML=newDiscoveries(data,summary.id)+'<span>'+bilingual("个人最佳","Personal best")+' '+
      (best ? data.fmt(best.time) : '—')+'</span>';
  }
  function routeChoices(data) {
    const select=$('r5BoardRoute');
    const current=select.value;
    while(select.options.length>2) select.remove(2);
    for (const [,,id] of data.fusion) {
      if (!data.known[id] && !data.records.some(row=>row.fusions?.includes(id))) continue;
      select.add(new Option(label(data,id),id));
    }
    if (Array.from(select.options).some(option=>option.value===current)) select.value=current;
  }
  try {
    if (localStorage.getItem("lostship.rc3.motion")==="reduce") document.body.classList.add("rc3-still");
  } catch {}
  root.SurvivorRC3={icon,recipe,cards,pause,archive,gate,result,routeChoices,starterPreview,strip,discovery,stopPreviews};
})(globalThis);
