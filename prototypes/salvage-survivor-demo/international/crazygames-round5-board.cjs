const {swap}=require("./crazygames-round3-rules.cjs");

function ruleset() {
  const routes=["thunderhive","blastwheel","eventhorizon","ionbastion"];
  const order=(a,b)=>b.time-a.time || b.kills-a.kills || a.date-b.date || a.id.localeCompare(b.id);
  const categories=row=>["all",...(row.fusions.length ? row.fusions : ["none"])];
  const brackets=["zero","refitted","reserved","refitted-reserved","unknown"];
  const modes=["standard","endless"];
  function normalize(id,mode,stats,meta) {
    if (!stats || !Number.isFinite(stats.time) || stats.time<0 || !Number.isSafeInteger(stats.kills)) return null;
    return {id,mode,rule:meta.rule,bracket:meta.bracket,starter:meta.starter,
      date:stats.date ?? meta.date,time:stats.time,kills:stats.kills,level:stats.level || 1,
      credits:stats.credits || 0,complete:!!stats.complete,
      bosses:stats.bosses ?? Number(!!stats.bossKilled),threat:stats.threat || 0,
      reason:stats.reason || (stats.withdrawn?"returned":stats.victory?"complete":"lost"),
      fusions:routes.filter(key=>stats.fused?.[key]),evolutions:Object.values(stats.evolved || {}),
      active:{...stats.active},passive:{...stats.passive},upgrades:{...stats.upgrades}};
  }
  function valid(row) {
    return row && typeof row.id==="string" && modes.includes(row.mode) &&
      typeof row.rule==="string" && row.rule.length<=48 && brackets.includes(row.bracket) &&
      typeof row.starter==="string" && Number.isFinite(row.date) && row.date>=0 &&
      Number.isFinite(row.time) && row.time>=0 && Number.isSafeInteger(row.kills) && row.kills>=0 &&
      (row.mode!=="standard" || row.time<=900) && (row.mode!=="endless" || row.time>=900) &&
      Array.isArray(row.fusions) && row.fusions.every(key=>routes.includes(key));
  }
  function record(profile, entry) {
    if (!valid(entry)) return false;
    const board=profile.voyages ||= {version:1,legacyMigrated:false,entries:[]};
    const key=row=>row.id+":"+row.mode;
    if (board.entries.some(row=>key(row)===key(entry))) return false;
    const groups=new Map();
    for (const row of [...board.entries,entry]) {
      for (const category of categories(row)) {
        const group=[row.mode,row.rule,row.bracket,category].join("/");
        if (!groups.has(group)) groups.set(group,[]);
        groups.get(group).push(row);
      }
    }
    const retained=new Map();
    for (const group of groups.values()) for (const row of group.sort(order).slice(0,10))
      retained.set(key(row),row);
    if (!retained.has(key(entry))) return false;
    board.entries=[...retained.values()];
    return true;
  }
  function migrate(profile, receipts) {
    const data=profile.voyages ||= {version:1,legacyMigrated:false,entries:[]};
    if (data.legacyMigrated) return false;
    for (const receipt of receipts) {
      if (receipt.voyage || receipt.time>900) continue;
      record(profile,normalize(receipt.id,"standard",receipt,{
        rule:"legacy",bracket:"unknown",starter:"unknown",date:0,
      }));
    }
    data.legacyMigrated=true;
    return true;
  }
  function entries(profile, mode, rule, bracket, route="all") {
    return (profile.voyages?.entries || []).filter(row=>row.mode===mode &&
      (!rule || row.rule===rule) && (!bracket || row.bracket===bracket) &&
      categories(row).includes(route)).sort(order).slice(0,10);
  }
  return {normalize,valid,record,migrate,entries};
}

function persistence(source) {
  function edit(from,to) { source=swap(source,from,to); }
  edit("  const B = root.SurvivorBalance;",
    "  const B = root.SurvivorBalance;\n  const r5Board = ("+ruleset+")();");
  edit("Math.min(900, time)", "time");
  edit("item.time < 0 || item.time > 900", "item.time < 0");
  edit("    const archive = profile.discoveries;",
    `    const voyages=profile.voyages;
    if (voyages !== undefined && (!voyages || voyages.version!==1 ||
      typeof voyages.legacyMigrated!=="boolean" || !Array.isArray(voyages.entries) ||
      new Set(voyages.entries.map(row=>row?.id+":"+row?.mode)).size!==voyages.entries.length ||
      voyages.entries.some(row=>!r5Board.valid(row)))) throw Error("航行纪录无效，原数据已保留");
    const archive = profile.discoveries;`);
  edit("        let changed = false;\n        for (const receipt of record.receipts)",
    "        let changed = r5Board.migrate(record.profile,record.receipts);\n        for (const receipt of record.receipts)");
  edit("          if (!qa) checkpointDiscoveries(record.profile, id, snapshot);",
    `          if (!qa) {
            checkpointDiscoveries(record.profile, id, snapshot);
            const voyage=snapshot.game?.r5;
            if (voyage?.standard)
              r5Board.record(record.profile,r5Board.normalize(id,"standard",voyage.standard,voyage.conditions));
          }`);
  edit("            receiptDiscoveries(record.profile, receipt);",
    `            receiptDiscoveries(record.profile, receipt);
            const voyage=summary.voyage;
            if (voyage) {
              r5Board.record(record.profile,r5Board.normalize(id,"standard",voyage.standard,voyage.conditions));
              if (voyage.endless)
                r5Board.record(record.profile,r5Board.normalize(id,"endless",voyage.endless,voyage.conditions));
            }`);
  return source;
}
module.exports={ruleset,persistence};
