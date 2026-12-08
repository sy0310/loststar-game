/* The input remains the engine's unmodified text queue and actual hit values. */
(function (root) {
  "use strict";

  function label(ctx, text, point, value, alpha, size) {
    ctx.globalAlpha = alpha;
    ctx.font = "bold " + size + "px monospace";
    ctx.fillStyle = "#11101e";
    ctx.fillText(value, point.x+1, point.y+1);
    ctx.fillStyle = text.color;
    ctx.fillText(value, point.x, point.y);
  }

  function drawNumbers(ctx, game, project, width, height) {
    const texts = game.texts;
    if (!texts.length) return;
    const quiet = root.SurvivorRC321.reducedMotion();
    const ship = project(game.p.x, game.p.y);
    const groups = [];
    const cells = new Map();
    ctx.save();
    for (const text of texts) {
      const point = project(text.x,text.y);
      if (point.x < -30 || point.y < 16 || point.x > width || point.y > height+18) continue;
      if (typeof text.s !== "number") {
        label(ctx,text,point,root.SurvivorI18n.text(text.s),Math.min(1,text.t/.3),10);
        continue;
      }
      // Neighboring hits often share a silhouette. Keep the strongest actual hit in each cluster.
      const column = Math.floor(point.x/36);
      const row = Math.floor(point.y/24);
      let hit;
      for (let y=row-1;y<=row+1&&!hit;y++) {
        for (let x=column-1;x<=column+1&&!hit;x++) {
          const player = cells.get(y*4096+x);
          if (player && Math.abs(player.x-point.x)<31 && Math.abs(player.y-point.y)<19) hit=player;
        }
      }
      if (hit) {
        hit.count++;
        if (text.s > hit.text.s || (text.s === hit.text.s && text.t > hit.text.t)) hit.text=text;
      } else {
        hit={...point,text,count:1};
        cells.set(row*4096+column,hit);
        groups.push(hit);
      }
    }

    const dense = groups.length > 8;
    const budget = width < 550 ? 7 : width < 950 ? 10 : 13;
    groups.sort((a,b)=>(b.text.s>=40)-(a.text.s>=40) || b.text.t-a.text.t || b.text.s-a.text.s);
    const placed = [];
    for (const hit of groups) {
      if (placed.length >= budget) break;
      const {text,count}=hit;
      const strong=text.s>=40;
      const value=String(text.s)+(count>1?" ·"+count:"");
      const span=value.length*6+3;
      const point={
        x:Math.max(4,Math.min(width-span,hit.x-6)),
        y:hit.y-5-(quiet?0:Math.min(10,(.45-text.t)*24)),
      };
      if (Math.abs(point.x+span/2-ship.x)<43 && Math.abs(point.y-ship.y)<37) point.y=ship.y-40;
      if (point.y<34 || placed.some(rect=>point.x<rect.right&&point.x+span>rect.x&&Math.abs(rect.y-point.y)<12)) continue;
      placed.push({...point,right:point.x+span});
      label(ctx,text,point,value,Math.min(1,text.t/.16)*(strong?.97:dense?.61:.8),strong?11:9);
    }
    ctx.restore();
  }

  root.SurvivorRC348={drawNumbers};
})(globalThis);
