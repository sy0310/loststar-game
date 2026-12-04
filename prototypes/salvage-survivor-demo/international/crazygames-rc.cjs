const assert = require("node:assert/strict");
const { swap } = require("./crazygames-round3-rules.cjs");

const growths = ["EG0", "EG2", "EG2B", "EG2R"];
const baseGameSha = "7d82323f79658840adae16beac041bd53eb122483df984b5efcc6cae8402a922";

function gameRules(source, growth, { presentation = false } = {}) {
  assert(growths.includes(growth));
  if (growth === "EG2" && !presentation) return source;
  const edit = (before, after) => { source = swap(source, before, after); };
  edit('        r5Growth: "EG2",', `        r5Growth: "${growth}",`);
  edit('const r5Growths = ["EG0","EG1","EG2"];',
    'const r5Growths = ["EG0","EG1","EG2","EG1B","EG2B","EG2R"];');
  edit('if (game.rules.r5Growth==="EG2")',
    'if (["EG2","EG2B","EG2R"].includes(game.rules.r5Growth))');
  edit('        const round2Fire = recommendation?.kind', `        const scheduled=rcGrowthOffer(available,picks,candidates);
        if (scheduled) { add(scheduled); break; }
        const round2Fire = recommendation?.kind`);
  edit('    for (const option of r5GrowthOptions(g)) add(option);',
    '    const growthCards=r5GrowthOptions(g);\n    for (const option of runRules().r5Growth==="EG2R" ? growthCards.slice(0,1) : growthCards) add(option);');
  edit('  function r5Card(option,index) {', `  function rcGrowthOffer(available,picks,ordinary) {
    if (picks.length!==2) return null;
    const rule=runRules().r5Growth;
    if (rule!=="EG2B" && rule!=="EG2R" && rule!=="EG1B") return null;
    const cards=available.filter(card=>card.kind==="r5Growth");
    if (!cards.length) return null;
    if (rule!=="EG2R") {
      if (g.level%3!==0) return null;
      const preferred=cards.filter(card=>card.id.startsWith("r5Tune-")===(g.level%6===0));
      const choices=preferred.length ? preferred : cards;
      return choices[Math.floor(g.level/3)%choices.length];
    }
    const fusion=Object.keys(g.fused)[0];
    if (!fusion || g.time<1050 || g.level%2!==0 || g.p.hp/g.p.maxhp<.39) return null;
    const near=EVO.some(([weapon,partner])=>!g.evolved[weapon] && g.active[weapon]>=4 &&
      g.passive[partner]>=3 && ordinary.some(card=>card.id===weapon || card.id===partner));
    if (near) return null;
    // Alternate the lead fusion with utility. Regular and advanced choices already placed stay available.
    const lead=cards.find(card=>card.id==="r5Tune-"+fusion);
    const utility=cards.filter(card=>!card.id.startsWith("r5Tune-"));
    return (g.level%4===0 && lead) || (utility.length ? utility[Math.floor(g.level/4)%utility.length] : cards[0]);
  }
  const rcChaseClock=()=>r5Open() && runRules().r5Growth==="EG2R" ? Math.min(3600,g.time) : g.time;
  function r5Card(option,index) {`);
  source=source.replaceAll('Math.max(0, g.time - 300) * B.assault.lateProjectileScale',
    'Math.max(0, rcChaseClock() - 300) * B.assault.lateProjectileScale');
  edit('Math.max(0, g.time - B.assault.lateSpeedAfter) *',
    'Math.max(0, rcChaseClock() - B.assault.lateSpeedAfter) *');
  edit('return Math.min(1.65,stage*.19+elapsed/3450+(g.r5.surge?.32:0));', `const e3Elapsed=g.rules.r5Growth==="EG2R" ? Math.min(2700,elapsed) : elapsed;
    return Math.min(1.65,stage*.19+e3Elapsed/3450+(g.r5.surge?.32:0));`);
  if (presentation) {
    edit('    $("r5GateBuild").textContent=[...Object.values(stat.evolved),...Object.keys(stat.fused)]',
      '    $("r5GateBuild").textContent=[...new Set([...Object.keys(stat.active).map(id=>stat.evolved[id] || id),...Object.keys(stat.fused)])]');
    edit('    $("r5GateBest").innerHTML=round2Label("最长航行 ","Best voyage ")+fmt(best?.time || 0);',
      '    $("r5GateBest").innerHTML=round2Label("无尽最佳 ","Endless best ")+(best ? fmt(best.time) : "—");');
    edit('r5NextTier(g.time),best?.time].join("/")',
      'r5NextTier(g.time),best?.time,document.documentElement?.lang].join("/")');
  }
  return source;
}

module.exports = { baseGameSha, gameRules, growths };
