/* W07 optical feedback. All world objects, timers, and damage remain owned by game.js. */
(function (root) {
  "use strict";
  const base = root.SurvivorRC327;
  const fragments = root.SurvivorBuild.prismOptics === "facets";
  const releaseArcs = new WeakSet();
  const traces = new WeakMap();
  const marks = new WeakMap();
  const art = () => root.SurvivorArt;
  const reduced = () => root.SurvivorRC321.reducedMotion();

  function mark(game,kind,x,y,heading) {
    let events=marks.get(game);
    if (!events) {
      events=[];
      marks.set(game,events);
    }
    events.push({kind,x,y,heading,time:game.time});
    if (events.length>28) events.shift();
  }

  function launched(game,shot,heading) {
    traces.set(shot,{last:{x:shot.x,y:shot.y},earlier:[]});
    mark(game,"launch",shot.x,shot.y,heading);
  }

  function sampledTrail(game,shot,heading) {
    let trace=traces.get(shot);
    if (!trace) {
      trace={last:{x:shot.x,y:shot.y},earlier:[]};
      traces.set(shot,trace);
      return trace.earlier;
    }
    const traveled=Math.hypot(shot.x-trace.last.x,shot.y-trace.last.y);
    if (traveled>36) trace.earlier.length=0;
    else if (traveled>=7) {
      trace.earlier.push({...trace.last,time:game.time,heading});
      if (trace.earlier.length>3) trace.earlier.shift();
    }
    if (traveled>=7) trace.last={x:shot.x,y:shot.y};
    return trace.earlier;
  }

  function crystal(ctx,game,shot,point,heading,toScreen) {
    const renderer=art(), still=reduced();
    if (!still) {
      const path=sampledTrail(game,shot,heading);
      const first=fragments?0:path.length-1;
      for (let i=Math.max(0,first);i<path.length;i++) {
        const sample=path[i];
        const age=game.time-sample.time;
        const distance=Math.hypot(shot.x-sample.x,shot.y-sample.y);
        if (age>.09||distance>32||distance<7) continue;
        const onScreen=toScreen(sample.x,sample.y);
        renderer.draw(ctx,"rc329_shard",onScreen.x,onScreen.y,{
          angle:sample.heading+Math.PI/2,frame:i%2,
          alpha:(fragments?.77:.48)*Math.max(0,1-age/.09),
        });
      }
    }
    renderer.draw(ctx,"rc327_crystal",point.x,point.y,{
      angle:heading+Math.PI/2,frame:still?0:Math.floor(game.time*18)%2,
    });
  }

  function hits(ctx,game,toScreen) {
    const events=marks.get(game);
    if (!events) return;
    const still=reduced();
    for (const event of events) {
      const launch=event.kind==="launch";
      const duration=launch?(fragments?.126:.154):(fragments?.21:.19);
      const age=(game.time-event.time)/duration;
      if (age<0||age>=1) continue;
      const point=toScreen(event.x,event.y);
      art().draw(ctx,launch?"rc329_launch":"rc329_impact",point.x,point.y,{
        frame:still?0:Math.floor(age*4),
        angle:launch?event.heading+Math.PI/2:0,
        alpha:Math.min(1,1.25-age),
      });
    }
  }

  base.onPrismHit=(game,enemy)=>mark(game,"impact",enemy.x,enemy.y,0);
  base.prismHits=hits;
  root.SurvivorRC329={
    launched,crystal,
    markReleaseArc:arc=>releaseArcs.add(arc),
    isReleaseArc:arc=>releaseArcs.has(arc),
  };
})(globalThis);
