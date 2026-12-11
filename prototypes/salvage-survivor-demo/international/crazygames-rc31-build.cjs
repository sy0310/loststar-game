const fs = require("node:fs");
const path = require("node:path");

function replace(source, before, after) {
  const at = source.indexOf(before);
  if (at < 0 || source.indexOf(before, at + before.length) >= 0)
    throw new Error("Expected one RC3 anchor: " + before);
  return source.slice(0, at) + after + source.slice(at + before.length);
}

function region(source, start, end, transform) {
  const left = source.indexOf(start);
  const right = source.indexOf(end, left + start.length);
  if (left < 0 || right < 0) throw new Error("Missing RC3 region: " + start);
  return source.slice(0, left) + transform(source.slice(left, right)) + source.slice(right);
}

const localized = (zh, en) => '<span data-i18n-skip><span class="r2-zh" lang="zh-CN">' + zh +
  '</span><span class="r2-en" lang="en">' + en + '</span></span>';
const scroll = content => '<div class="rc31-scroll" tabindex="0" role="region" aria-label="Panel contents">' + content + '</div>';
const footer = content => '<footer class="rc31-actions">' + content + '</footer>';

function layout(html) {
  html = replace(html, '</head>', '<link rel="stylesheet" href="./src/rc31.css"></head>');
  html = replace(html, 'rc3-ui rc3-a"', 'rc3-ui rc3-a rc31"');
  html = replace(html, '<div id="footHint" hidden>按住并拖动 · 自动攻击</div>',
    '<div id="footHint" hidden>按住并拖动 · 自动攻击</div><div id="rc31TouchFlightHint">'+
    localized("按住并拖动 · 武器自动攻击","Drag to move · Auto-fire")+'</div>');
  html = region(html, '<div id="hud" hidden>', '<div id="toast"', old => {
    const pluck = (marker, next) => old.slice(old.indexOf(marker), old.indexOf(next, old.indexOf(marker)));
    const hull = pluck('<div class="ship-health">','<div class="run-clock">') +
      pluck('<div id="xpWrap">','      </div>\n      <div id="bossBar"');
    const telemetry = pluck('<div class="run-clock">','        </div>\n        <div id="r5Threat"');
    const threat = pluck('<div id="r5Threat"','<div id="xpWrap">');
    const boss = pluck('<div id="bossBar"','<div id="encounterNotice"');
    const notice = old.slice(old.indexOf('<div id="encounterNotice"'));
    return '<div id="hud" hidden><div class="rc31-hull">'+hull+'</div>'+
      '<div class="rc31-alerts">'+threat+boss+notice+'</div>'+
      '<div class="hud-top rc31-telemetry">'+telemetry+'</div></div>\n      ';
  });
  html = region(html,'<section class="overlay" id="upgrade"','<section class="overlay" id="pause"',old=>{
    old=region(old,'<div class="subtitle">','<div class="upgrade-list"',body=>'<header class="rc31-upgrade-head">'+body+'</header>');
    old=region(old,'<div class="upgrade-list"','<button\n          id="rerollBtn"',scroll);
    return region(old,'<button\n          id="rerollBtn"','\n      </section>',footer);
  });
  html = region(html, '<section class="overlay" id="pause"', '      <section\n        class="overlay dock-overlay"\n        id="dock"', old => {
    const resume = '<button class="primary" id="resumeBtn">继续战斗</button>';
    const leave = '<button class="secondary" id="leaveBtn">结束本局并结算</button>';
    old = replace(replace(old, resume, ''), leave, '');
    old = replace(old, '<p class="small">'+localized('WASD / 方向键移动 · P 暂停 · 武器自动攻击','WASD / arrows to move · P to pause · Auto-fire')+'</p>',
      '<p class="small"><span class="rc31-keyboard">'+localized('WASD / 方向键移动 · P 暂停 · 武器自动攻击','WASD / arrows to move · P to pause · Auto-fire')+
      '</span><span class="rc31-touch">'+localized('按住并拖动移动 · 右上角暂停 · 武器自动攻击','Drag to move · Tap pause at the top right · Auto-fire')+'</span></p>');
    for (const [id,zh,en] of [['rc3PauseActive','武器槽','Weapon slots'],['rc3PausePassive','配件槽','Support slots']])
      old = replace(old,'<div id="'+id+'"','<h4>'+localized(zh,en)+'</h4><div id="'+id+'"');
    return region(old,'<div class="rc3-pause-grid">','      </section>\n\n',body=>scroll(body)+footer(resume+leave));
  });
  html = region(html,'<section class="overlay dock-overlay" id="r3Archive"','<section class="overlay r5-panel" id="r5Gate"',old=>{
    old=replace(old,'<header class="r3-archive-head">','<div class="rc31-archive-head"><header class="r3-archive-head">');
    old=replace(old,'</nav>','</nav></div>');
    old=region(old,'<ul id="rc3ArchiveArms"','<button id="r3ArchiveClose"',body=>
      scroll(body+'<section id="rc31ArchiveDetail" aria-label="Equipment details" hidden></section>'));
    return region(old,'<button id="r3ArchiveClose"','\n      </section>',footer);
  });
  html = region(html,'<section class="overlay r5-panel" id="r5Gate"','<section class="overlay r5-panel" id="r5BoardScreen"',old=>{
    old=replace(old,'<header>','<header class="rc31-breakthrough">');
    old=replace(old,'</h2></header>','</h2><img src="./assets/a01/hangar@2x.png" alt="" width="96" height="96"></header>');
    old=region(old,'<p id="r5GateNumbers"','<div class="r5-actions">',scroll);
    return region(old,'<div class="r5-actions">','\n      </section>',footer);
  });
  return region(html,'<section class="overlay" id="results"','\n    </div>\n    <script>',old=>{
    old=region(old,'<p class="small" id="resultPerkHint"','<div class="r3-action-row">',scroll);
    return region(old,'<div class="r3-action-row">','\n      </section>',footer);
  });
}

function build(root, commit) {
  const index = path.join(root, 'index.html');
  const html = layout(fs.readFileSync(index, 'utf8')).replace(/window\.SurvivorBuild = (\{[^\n]+\});/, (_, json) =>
    'window.SurvivorBuild = '+JSON.stringify({...JSON.parse(json),version:'0.7.0-rc3.1',review:'RC3.1',
      baseline:'7ba3495',commit,dirty:false,parentSha256:'f462a8ab927f2871bedbe8d33c32d1145d4fea8de46a036fbc27092e5984e6cf'})+';');
  fs.writeFileSync(index,html);
  fs.copyFileSync(path.join(__dirname,'rc3/ui.js'), path.join(root,'src/rc3-ui.js'));
  fs.copyFileSync(path.join(__dirname,'rc3/refinement.css'), path.join(root,'src/rc31.css'));
}
if (require.main === module) build(process.argv[2],process.argv[3]);
module.exports={layout,build};
