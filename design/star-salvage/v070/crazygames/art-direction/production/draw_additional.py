#!/usr/bin/env python3
"""Original pixel art for the four-board CrazyGames review candidate."""
import argparse
import hashlib
import json
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from draw_assets import (AMBER, ASH, BRASS, CYAN, ICE, INK, IVORY, LILAC, NEAREST,
                         OCEAN, PLUM, PURPLE, SILVER, STEEL, VOID, WHITE, Paint, flame)

ROOT = Path(__file__).resolve().parent
RED, HOT, GOLD, MINT = "#a8405c", "#ff7469", "#ffcb8a", "#7ce6a9"
PINK, IRIS = "#ed80cf", "#58316b"
TAU = math.tau


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class Export:
    def __init__(self, output, baseline):
        self.output = output
        self.baseline = baseline
        self.entries = {}
        for subdir in ("native", "runtime", "layers"):
            (output / subdir).mkdir(exist_ok=True, parents=True)

    def write(self, id, frames, *, kind=None, durations=None, reference=None, layers=None):
        width, height = frames[0].size
        sheet = Image.new("RGBA", (width * len(frames), height))
        base = self.baseline.get(reference or id, {})
        specs = []
        for i, frame in enumerate(frames):
            assert frame.size == (width, height)
            sheet.alpha_composite(frame, (i * width, 0))
            old = base.get("frames")
            if old:
                original_frame = old[min(i, len(old)-1)]
                ax, ay = original_frame["anchor"]
                anchor = [ax * width / original_frame["width"], ay * height / original_frame["height"]]
            else:
                anchor = [width/2, height/2]
            data = dict(x=i*width, y=0, width=width, height=height, anchor=anchor, bounds=frame.getbbox())
            if durations:
                data["durationMs"] = durations[i]
            specs.append(data)
        native = self.output / "native" / f"{id}.png"
        runtime = self.output / "runtime" / f"{id}@2x.png"
        sheet.save(native, optimize=True)
        sheet.resize((sheet.width*2, sheet.height*2), NEAREST).save(runtime, optimize=True)
        result = dict(nativeSize=sheet.size, sha256=digest(runtime), nativeSha256=digest(native),
                      frames=specs, kind=kind or base.get("kind", "sprite"))
        if base:
            result["reference"] = {key: base[key] for key in (
                "src", "sha256", "nativeSize", "center", "collisionRadius", "collisionCircles",
                "weaponAnchors", "muzzleAnchors", "launchAnchors", "exhaustAnchors", "forward"
            ) if key in base}
        if layers:
            result["layers"] = {}
            for name, image in layers.items():
                layer = self.output / "layers" / f"{id}-{name}.png"
                image.save(layer, optimize=True)
                result["layers"][name] = digest(layer)
        self.entries[id] = result

    def sprite(self, id, draw, size=None, kind=None):
        w, h = size or self.baseline[id]["nativeSize"]
        p = grid(w, h)
        draw(p)
        self.write(id, [p.image], kind=kind)

    def atlas(self, id, size, times, draw, reference=None):
        frames = []
        for i, _ in enumerate(times):
            p = grid(*size)
            draw(p, i)
            frames.append(p.image)
        self.write(id, frames, kind="atlas", durations=times, reference=reference)


def grid(w, h):
    return Paint(w, h, lambda x, y: (round(x*(w-1)/24), round(y*(h-1)/24)))


def point(x, y, rx, ry, theta):
    return (x+rx*math.cos(theta), y+ry*math.sin(theta))


def ring(p, x, y, rx, ry, color, *, start=0, end=TAU, thick=1):
    steps = max(8, round((end-start)*max(rx,ry)))
    p.line(color, *(point(x,y,rx,ry,start+(end-start)*i/steps) for i in range(steps+1)), width=thick)


def jewel(p, x, y, width, height, colors):
    outer, mid, edge, bright = colors
    p.poly(outer,(x,y-height),(x+width,y),(x,y+height),(x-width,y))
    p.poly(mid,(x,y-height+1),(x+width-1,y),(x,y+height-1),(x-width+1,y))
    p.poly(edge,(x,y-height+1),(x,y+1),(x-width+1,y))
    p.line(bright,(x,y-height+2),(x-width+2,y),(x-.5,y+height-2))
    p.dot(bright,x,y,.7)


# A separate silhouette is drawn for each regular and elite archetype. Coordinates
# use the original actor grid; side modules keep the same center and orientation.
HULLS = {
    "skimmer": [(12,2),(15,8),(20,9),(22,14),(18,13),(15,17),(12,22),(9,17),(6,13),(2,14),(4,9),(9,8)],
    "ranger": [(7,4),(9,4),(10,8),(11,6),(13,6),(14,8),(15,4),(17,4),(18,9),(21,10),(20,17),(16,19),(14,17),(12,22),(10,17),(8,19),(4,17),(3,10),(6,9)],
    "tank": [(7,3),(17,3),(20,7),(20,10),(23,12),(23,19),(19,22),(5,22),(1,19),(1,12),(4,10),(4,7)],
    "lancer": [(12,1),(15,6),(15,11),(19,15),(18,20),(14,18),(13,21),(10,21),(9,18),(6,20),(5,15),(9,11),(9,6)],
    "sentinel": [(7,2),(10,2),(11,5),(13,5),(14,2),(17,2),(20,5),(21,9),(22,19),(18,23),(15,21),(9,21),(6,23),(2,19),(3,9),(4,5)],
    "minelayer": [(9,2),(15,2),(18,6),(18,8),(22,8),(23,13),(21,19),(17,19),(15,22),(9,22),(7,19),(3,19),(1,13),(2,8),(6,8),(6,6)],
    "courier": [(12,1),(15,5),(16,8),(21,9),(23,13),(22,17),(19,19),(17,17),(15,21),(13,23),(10,22),(8,18),(4,19),(1,17),(1,12),(4,9),(8,8)],
    "elite": [(4,1),(7,5),(8,10),(11,7),(13,7),(16,10),(17,5),(20,1),(22,5),(21,13),(18,18),(15,20),(14,23),(10,23),(9,20),(6,18),(3,13),(2,5)],
    "elite_raider": [(3,2),(6,5),(8,10),(11,9),(12,2),(13,9),(16,10),(19,5),(22,3),(21,14),(20,20),(18,23),(15,21),(12,23),(8,21),(5,23),(3,20),(2,14)],
    "elite_warden": [(5,3),(9,2),(15,2),(19,3),(21,7),(22,14),(21,19),(18,22),(15,20),(9,20),(6,22),(3,19),(2,14),(3,7)],
    "elite_reaver": [(3,3),(6,3),(8,8),(6,12),(8,15),(11,8),(13,8),(16,15),(18,12),(16,8),(18,3),(21,3),(23,8),(21,16),(16,20),(14,21),(10,21),(8,20),(3,16),(1,8)],
    "elite_hive": [(8,2),(16,2),(18,5),(21,5),(23,8),(23,17),(19,21),(16,19),(15,23),(9,23),(8,19),(5,21),(1,17),(1,8),(3,5),(6,5)],
}


def plating(p, boundary, accent, host=True):
    p.poly(INK, *boundary)
    inset = [(12+(x-12)*.86,12+(y-12)*.88) for x,y in boundary]
    p.poly(STEEL, *inset)
    shift = [(12+(x-12)*.78,10.5+(y-12)*.68) for x,y in boundary]
    p.poly(ASH, *shift)
    p.poly(VOID,(9,7),(15,7),(16,13),(14,19),(10,19),(8,13))
    p.poly(PLUM,(10,5),(14,5),(15,11),(13,16),(11,16),(9,11))
    p.poly(accent,(11,8),(13,8),(14,11),(12,14),(10,11))
    p.dot(GOLD if host else ICE,12,10,1.4)
    for index,(x,y) in enumerate(inset):
        if index % 2:
            p.line(SILVER,(x,y),(x+(12-x)*.22,y+(12-y)*.22))
        if not index % 3:
            p.dot(VOID,x+(12-x)*.20,y+(12-y)*.21,.6)


def arm_segment(p, angle, start, end, radius, colors, aspect=1):
    points = [point(12,12,radius, radius*aspect, start+angle),
              point(12,12,radius, radius*aspect, end+angle)]
    ring(p,12,12,radius,radius*aspect,INK,start=start+angle,end=end+angle,thick=6)
    ring(p,12,12,radius,radius*aspect,colors[0],start=start+angle,end=end+angle,thick=4)
    ring(p,12,12,radius-.45,radius*aspect-.35,colors[1],start=start+angle,end=end+angle)
    for x,y in points:
        p.dot(colors[2],x,y,.85)


def actor(ex, id):
    spec=ex.baseline[id]
    w,h=spec["nativeSize"]
    p=grid(w,h)
    if id in HULLS:
        friendly=id=="courier"
        accent=OCEAN if friendly else RED
        plating(p,HULLS[id],accent,not friendly)
        if id in ("ranger","sentinel","elite_raider"):
            for x in (6.8,15.2):
                p.poly(VOID,(x,6),(x+2.1,5),(x+2.6,12),(x+2.2,17),(x,17))
                p.line(SILVER,(x+.1,7),(x+.1,14))
                p.line(HOT,(x+.6,6),(x+1.6,6))
        if id in ("tank","elite_warden"):
            for x in (5,17):
                for y in (8,11,14,17):
                    p.line(INK,(x-1,y),(x+2,y))
                    p.line(BRASS,(x,y-.6),(x+2,y-.6))
        if id in ("minelayer","elite_hive"):
            for x in (5,19):
                for y in (10,14,17):
                    jewel(p,x,y,1.55,1.55,(INK,IRIS,BRASS,AMBER))
        if id in ("lancer","elite_reaver"):
            for x,sign in ((6.5,-1),(17.5,1)):
                p.line(HOT,(x,13),(x+sign*1.7,8))
        if friendly:
            p.line(MINT,(7,14),(10,16),(14,16),(17,14))
            p.line(ICE,(10,4),(12,3),(14,4))
    elif id=="wisp":
        ring(p,12,12,9.5,6.2,IRIS,start=.2,end=3.7)
        jewel(p,12,10,6.8,8,(INK,IRIS,RED,HOT))
        p.poly(PLUM,(8,13),(12,15),(16,13),(14,20),(12,23),(10,20))
        p.line(PINK,(8,10),(10,13),(12,15),(15,12))
        p.line(GOLD,(12,5),(12,12))
        for x,y in [(3,10),(18,7),(20,15),(7,19)]:
            p.dot(LILAC,x,y,1.3)
    elif id in ("watcher","boss"):
        for i in range(4 if id=="boss" else 3):
            arm_segment(p,i*TAU/(4 if id=="boss" else 3),.17,1.25,8.7,(STEEL,ASH,BRASS))
        jewel(p,12,11.6,6.4,3.8,(INK,PLUM,RED,HOT))
        ring(p,12,12,4.7,4.7,BRASS)
        p.line(IVORY,(12,9),(12,14))
        if id=="boss":
            for x in (4.5,19.5):
                p.poly(INK,(x-3,13),(x,8),(x+2,9),(x+3,14),(x,16))
                p.line(HOT,(x,10),(x,13))
    else:
        # Draw only inside the shipped multipart hit volumes, preserving the arm gaps.
        draw=ImageDraw.Draw(p.image)
        circles=spec["collisionCircles"]
        for i,a in enumerate(circles):
            for b in circles[i+1:]:
                dx,dy=b["x"]-a["x"],b["y"]-a["y"]
                if abs(dx) > 5 or math.hypot(dx,dy)>a["r"]+b["r"]+5:
                    continue
                start,end=(a["x"],a["y"]),(b["x"],b["y"])
                draw.line((start,end), fill=INK,width=6)
                draw.line((start,end), fill=PLUM,width=4)
                draw.line(((start[0]-1,start[1]),(end[0]-1,end[1])),fill=ASH,width=1)
        for part in circles:
            x,y,r=part["x"],part["y"],part["r"]
            bounds=(x-r,y-r,x+r,y+r)
            draw.ellipse(bounds,fill=INK)
            draw.polygon([(x-r+2,y-2),(x-1,y-r+1),(x+r-1,y-1),(x+r-2,y+r-2),
                          (x-r+3,y+r-1)],fill=STEEL)
            draw.line([(x-r+2,y-1),(x-1,y-r+2),(x+r-3,y-2)],fill=SILVER,width=1)
            draw.line([(x-r+3,y+2),(x+r-3,y+2)],fill=IRIS,width=2)
            if "core" in part["part"] or "deck" in part["part"]:
                draw.ellipse((x-3,y-3,x+3,y+3),fill=HOT)
                draw.point((x,y),fill=WHITE)
            elif "emitter" in part["part"] or "bow" in part["part"] or "forward" in part["part"]:
                draw.rectangle((x-1,y-3,x+1,y+1),fill=AMBER)
            elif "engine" in part["part"]:
                draw.rectangle((x-2,y+1,x+2,y+3),fill=RED)
    led=grid(w,h)
    for x,y in spec.get("exhaustAnchors",[]):
        ImageDraw.Draw(p.image).rectangle((max(0,int(x)-1),int(y)-1,min(w-1,int(x)+1),min(h-1,int(y))),fill=VOID)
        ImageDraw.Draw(led.image).point((int(x),min(h-1,int(y))),fill=MINT if id=="courier" else HOT)
    for x,y in spec.get("weaponAnchors",[]):
        ImageDraw.Draw(p.image).rectangle((int(x)-2,int(y)-1,int(x)+2,int(y)+1),fill=BRASS)
        ImageDraw.Draw(led.image).point((int(x),int(y)),fill=WHITE)
    ex.write(id,[Image.alpha_composite(p.image,led.image)],layers={"hull":p.image,"ports":led.image})
    if id.startswith(("elite","boss")) or id=="watcher":
        def charge(frame, phase):
            for dx,dy in [(-3.5,0),(3.5,0),(0,-3),(0,3)]:
                x=12+dx*(.65+phase*.13)
                y=12+dy*(.65+phase*.13)
                frame.dot((BRASS,AMBER,HOT,WHITE)[phase],x,y,1.1)
            ring(frame,12,12,4+phase*.35,4+phase*.35,(VOID,BRASS,RED,HOT)[phase],
                 start=phase*.5,end=phase*.5+2.8)
        ex.atlas(id+"_charge",(w,h),[65,70,75,100],charge)


def rocket(p, x=12, y=11, body=IVORY, thrust=CYAN, scale=1):
    def shape(color,*points):
        p.poly(color,*((x+dx*scale,y+dy*scale) for dx,dy in points))
    shape(INK,(0,-9),(4,-5),(4,4),(6,7),(-6,7),(-4,4),(-4,-5))
    shape(body,(0,-8),(3,-4),(3,3),(1,5),(-2,5),(-3,2),(-3,-4))
    shape(PURPLE,(-3,-2),(3,-2),(2,0),(-2,0))
    shape(AMBER,(-4,3),(-3,2),(-3,6),(-5,6))
    shape(AMBER,(3,2),(4,3),(5,6),(3,6))
    shape(thrust,(-2,6),(2,6),(0,11),(-1,9))
    shape(WHITE,(-1,6),(1,6),(0,9))


def wheel(p, fusion=False):
    for i in range(4 if fusion else 3):
        a=i*TAU/(4 if fusion else 3)
        points=[point(12,12,r,r,a+t) for r,t in [(3,.45),(9,.9),(11,.2),(10,-.48),(7,-.16),(5,.27)]]
        p.poly(INK,*points)
        p.poly(AMBER if fusion else LILAC,*[point(12,12,r,r,a+t) for r,t in [(4,.49),(8.9,.73),(10,.2),(9.5,-.35),(7,-.1)]])
        p.line(WHITE,*[point(12,12,r,r,a+t) for r,t in [(7,-.1),(9.5,-.35),(10,.2),(8.9,.73)]])
    jewel(p,12,12,4,4,(PLUM,BRASS,AMBER,WHITE))


def shield(p, evolved=False):
    p.poly(INK,(12,2),(21,6),(20,14),(18,18),(12,23),(6,18),(4,14),(3,6))
    p.poly(OCEAN,(12,3),(19,7),(18,14),(16,18),(12,21),(7,17),(5,12),(5,7))
    p.poly(PLUM,(12,5),(17,8),(17,13),(15,17),(12,19),(8,16),(7,12),(7,8))
    p.line(CYAN,(6,12),(7,7),(12,5),(17,8),(17,13),(15,17),(12,19))
    if evolved:
        p.line(AMBER,(4,7),(7,5),(12,4),(18,6),(20,8))
        p.line(WHITE,(9,12),(11,14),(15,9))


def well(p, level):
    for i in range(4):
        ring(p,12,12,10.5-i*1.5,7.8-i*1.2,(PLUM,PURPLE,LILAC,PINK)[i],
             start=.4+i*.54,end=5.0+i*.54,thick=1)
    if level==2:
        jewel(p,12,12,4,7,(INK,IRIS,LILAC,WHITE))
    elif level:
        ring(p,12,12,3.8,3.8,PINK)
    else:
        p.dot(CYAN,12,12,1.5)


def crosshair(p, lens=False):
    ring(p,12,12,7.7,7.7,ASH,thick=2)
    ring(p,12,12,5.5,5.5,OCEAN if lens else BRASS)
    for x,y,sx,sy in [(12,3,0,4),(21,12,-4,0),(12,21,0,-4),(3,12,4,0)]:
        p.line(IVORY,(x,y),(x+sx,y+sy))
    jewel(p,12,12,3,3,(INK,PLUM,CYAN if lens else AMBER,WHITE))


def utility(p, id):
    if id in ("lock","lens"):
        crosshair(p,id=="lens")
    elif id in ("prism","refraction","kaleidoscope"):
        jewel(p,12,12,6,10,(INK,IRIS,LILAC,ICE))
        for i in range(1 if id=="prism" else 3):
            p.line((CYAN,PINK,AMBER)[i],(18,11),(22,6+i*5))
        if id=="kaleidoscope":
            ring(p,12,12,10,7,ICE,start=.3,end=2.8)
    elif id in ("gravity","singularity","collapse","eventhorizon"):
        well(p,2 if id=="eventhorizon" else int(id in ("collapse","singularity")))
    elif id in ("armor","repairpod","cooler","capacitor"):
        p.poly(INK,(5,4),(17,4),(21,8),(21,17),(16,21),(5,20),(3,16),(3,6))
        p.poly(ASH,(6,5),(16,5),(19,9),(19,17),(15,19),(6,19),(5,15))
        p.poly(PLUM,(7,8),(15,8),(17,10),(17,15),(14,17),(7,16))
        accent={"armor":IVORY,"repairpod":MINT,"cooler":CYAN,"capacitor":AMBER}[id]
        if id=="repairpod":
            p.line(accent,(8,12),(16,12),width=3)
            p.line(accent,(12,8),(12,16),width=3)
        elif id=="cooler":
            for j in range(3):
                p.line(accent,(8,9+j*3),(15,9+j*3))
        elif id=="capacitor":
            p.poly(accent,(13,7),(9,13),(12,13),(10,17),(16,11),(13,11))
        else:
            p.line(accent,(7,9),(11,12),(16,9),width=2)
            p.line(accent,(7,13),(11,16),(16,13),width=2)
    elif id=="magnet":
        for x in (5,16):
            p.poly(PLUM,(x,4),(x+3,4),(x+3,13),(x+1,16),(x,13))
            p.line(HOT,(x,4),(x+3,4),width=3)
        ring(p,12,12,7,7,LILAC,start=0,end=math.pi,thick=3)
        p.dot(ICE,12,9,2)


def equipment(ex):
    for id in ["lock","lens","armor","repairpod","cooler","capacitor","magnet","prism",
               "refraction","kaleidoscope","gravity","singularity","collapse","eventhorizon"]:
        ex.sprite(id,lambda p,id=id: utility(p,id))
    for id in ("missile","meteorbarrage","missile_body"):
        ex.sprite(id,lambda p,id=id: [rocket(p,x,y,IVORY,CYAN if id!="meteorbarrage" else AMBER,s)
                  for x,y,s in ([(7,13,.52),(14,9,.74),(20,15,.45)] if id=="meteorbarrage" else [(12,11,.9)])])
    for id in ("blade","spiralsaw","blastwheel","blastwheel_hub"):
        ex.sprite(id,lambda p,id=id: wheel(p,id in ("blastwheel","blastwheel_hub")))
    for rank,id in enumerate(("blade_body","evolved_blade","blastwheel_blade")):
        def rotor(p,rank=rank):
            p.poly(INK,(9,3),(14,3),(21,5),(23,9),(22,14),(18,18),(11,19),(9,17),
                   (13,15),(16,12),(16,10),(13,9),(9,10),(5,14),(3,13),(5,8))
            p.poly((PURPLE,LILAC,BRASS)[rank],(10,4),(15,4),(20,6),(22,9),(20,13),(17,16),
                   (12,18),(11,17),(15,14),(17,11),(16,9),(13,8),(9,9),(6,12),(5,11),(6,7))
            p.line((LILAC,ICE,AMBER)[rank],(7,7),(10,5),(15,4),(20,6),(22,9),(20,13),(17,16),(12,18),width=2)
            p.line(WHITE,(15,4),(20,6),(22,9))
        ex.sprite(id,rotor,(24,24))
    ex.sprite("evolved_missile",lambda p:rocket(p,12,11,IVORY,AMBER,1),(24,24))
    ex.sprite("fused_prism",lambda p:jewel(p,12,12,9,11,(INK,IRIS,PINK,WHITE)),(16,24))
    for id in ("shield","reactiveaegis","ionbastion","piercebeam"):
        def icon(p,id=id):
            shield(p,id!="shield")
            if id in ("piercebeam","ionbastion"):
                p.poly(VOID,(2,10),(14,8),(20,9),(20,15),(14,16),(2,14))
                p.line(SILVER,(3,10),(16,10),width=3)
                p.line(CYAN if id=="piercebeam" else AMBER,(15,12),(23,12),width=2)
                p.line(WHITE,(18,12),(22,12))
        ex.sprite(id,icon)
    def mount(p):
        for x in (4.5,19.5):
            p.poly(INK,(x-3,2),(x+3,2),(x+3,17),(x+1,22),(x-2,22),(x-3,17))
            p.poly(ASH,(x-1.5,3),(x+1.5,3),(x+1.7,16),(x+.4,20),(x-1.6,19))
            p.line(IVORY,(x-1,6),(x-1,15),width=2)
            p.line(AMBER,(x-1,3),(x+1,3),width=2)
            p.line(ICE,(x,5),(x,8))
        p.poly(PLUM,(7,13),(17,13),(18,17),(6,17))
        jewel(p,12,15,3.5,3.5,(INK,BRASS,AMBER,WHITE))
    ex.sprite("bastion_mount",mount)
    ex.sprite("repair_pod",lambda p: utility(p,"repairpod"))
    ex.sprite("prism_crystal",lambda p:jewel(p,12,12,7,11,(INK,IRIS,LILAC,ICE)))
    ex.sprite("eventhorizon_core",lambda p:well(p,2))
    def ring_hardware(p):
        for i in range(6):
            arm_segment(p,i*TAU/6,.1,.82,8.8,(PLUM,LILAC,AMBER))
    ex.sprite("eventhorizon_ring",ring_hardware)


def pickup_effects(ex):
    ex.sprite("xp_crystal",lambda p:jewel(p,12,12,6,10,(INK,IRIS,LILAC,ICE)))
    def scrap(p):
        for angle in range(8):
            x,y=point(12,12,8,8,angle*TAU/8)
            p.poly(BRASS,(x-2,y-2),(x+2,y-2),(x+2,y+2),(x-2,y+2))
        ring(p,12,12,7,7,AMBER,thick=3)
        ring(p,12,12,3.2,3.2,IVORY)
    ex.sprite("scrap",scrap)
    ex.sprite("heal_pickup",lambda p:utility(p,"repairpod"),(24,24))
    ex.sprite("shield_piece",shield)
    def mine(p):
        ring(p,12,12,8,8,IRIS,thick=4)
        for i in range(6):
            x,y=point(12,12,9.4,9.4,i*TAU/6)
            p.line(AMBER,(x,y),point(12,12,6,6,i*TAU/6),width=2)
        jewel(p,12,12,5,5,(INK,RED,HOT,WHITE))
    ex.sprite("mine_marker",mine,(24,24))
    ex.sprite("threat",lambda p:jewel(p,12,12,4,8,(INK,RED,HOT,WHITE)))
    ex.sprite("pulse",lambda p:jewel(p,12,12,3.5,8,(INK,OCEAN,CYAN,ICE)))
    ex.sprite("beam_cap",lambda p:jewel(p,12,12,6,9,(INK,OCEAN,CYAN,WHITE)))
    ex.atlas("hostile_thruster",(24,24),[55,48,52,58],lambda p,i: hostile_flame(p,i))
    def burst(p,frame,theme):
        core,mid,rim=theme
        size=[2,4,6,8,9.4,10.6][frame]
        for arm in range(8):
            angle=(arm+.10+frame*.085)*TAU/8
            distance=size*(.64+((arm*7)%9)/27)
            x,y=point(12,12,distance,distance,angle)
            inner=point(12,12,distance*.34,distance*.34,angle)
            p.line(rim,inner,(x,y),width=1 if frame>2 else 2)
            p.dot(mid,x,y,1.1)
            if frame<3:
                p.dot(core,(x+12)/2,(y+12)/2,1.25)
        if frame<4:
            ring(p,12,12,size*.8,size*.68,mid,start=.3,end=5.8)
        if frame<3:
            jewel(p,12,12,3.5,3.5,(rim,mid,core,WHITE))
    for id,size,total,theme,times in [
        ("explosion",24,6,(WHITE,AMBER,RED),[55,65,70,75,70,65]),
        ("hit",24,4,(WHITE,GOLD,HOT),[35,45,55,60]),
        ("rail_muzzle",24,6,(WHITE,ICE,OCEAN),[25,25,30,30,35,35]),
        ("gravity_burst",48,6,(ICE,PINK,PURPLE),[65,65,90,105,80,75]),
        ("evolution_corona",48,6,(WHITE,AMBER,BRASS),[70,95,130,110,95,80]),
        ("fusion_nova",48,6,(WHITE,PINK,PURPLE),[70,95,135,115,95,90]),
        ("shield_break",32,6,(ICE,CYAN,OCEAN),[40,44,50,62,55,49]),
        ("warp_entry",32,6,(ICE,LILAC,PLUM),[70]*6),
        ("blastwheel_ignition",32,6,(WHITE,AMBER,RED),[38,45,52,52,55,60]),
    ]:
        def draw(p,phase,id=id,theme=theme):
            if id=="rail_muzzle":
                length=(10,9,8,7,5,3)[phase]
                p.poly(OCEAN,(12,17),(8,13),(12,15-length),(16,13))
                p.poly(CYAN,(12,16),(10,13),(12,16-length),(14,13))
                p.line(WHITE,(12,15),(12,15-length))
            elif id=="warp_entry":
                ring(p,12,14,3+phase*1.48,2+phase*.58,LILAC,thick=2)
                ring(p,12,14,2+phase*1.28,1.1+phase*.56,ICE)
                for x in (8,12,16):
                    p.line(PURPLE,(x,12),(x,5+phase))
            else:
                burst(p,phase,theme)
        ex.atlas(id,(size,size),times,draw)


def hostile_flame(p, phase):
    width=(4,5,4,5)[phase]
    length=(17,20,15,18)[phase]
    p.poly(RED,(12-width,3),(12+width,3),(12+1,length),(12,length+2),(11,length-2))
    p.poly(HOT,(9,3),(15,3),(13,length-2),(11,length-3))
    p.line(AMBER,(12,3),(12,length-7))


BIOMES = [
    ("deep_space",(22,17,50),(61,34,84),(18,45,79)),
    ("salvage_field",(18,17,34),(63,36,66),(53,32,51)),
    ("ring_station",(10,17,38),(54,39,73),(29,50,72)),
    ("gravity_zone",(17,10,37),(68,39,87),(37,25,70)),
    ("storm_corridor",(8,19,41),(45,48,90),(15,56,87)),
]


def environment(ex):
    w,h=768,432
    x,y=np.meshgrid(np.arange(w)/w*TAU,np.arange(h)/h*TAU)
    for index,(id,base,mist,edge) in enumerate(BIOMES):
        rng=random.Random(7201+index)
        noise=np.zeros((h,w))
        for freq,weight in [(1,.38),(2,.19),(3,.15),(5,.11),(9,.07),(18,.06),(37,.04)]:
            for _ in range(3):
                u=x+.23*np.sin(y*2+x+index)+.11*np.cos(y*3-x)
                v=y+.31*np.sin(x*2-y+index)
                noise+=np.sin(u*rng.randint(freq,2*freq)+v*rng.randint(-2*freq,2*freq)+rng.uniform(0,TAU))*weight/3
        drift=np.sin(y-x+1.15*np.sin(x+index))
        cloud=np.clip((noise+drift*.38-.10)*1.25,0,1)
        neon=np.clip((noise*-1+np.cos(x+y)*.24-.18)*.89,0,.48)
        if index==3:
            vortex=np.hypot(np.cos(x+.4)*.7,np.cos(y-1.5))
            cloud=np.clip(cloud+(np.sin(vortex*18+x-y)**8)*.12,0,1)
        bands=np.floor(cloud*14)/14
        array=(np.array(base)+bands[...,None]*np.array(mist)+neon[...,None]*np.array(edge)).clip(0,255).astype("uint8")
        sky=Image.fromarray(array).convert("RGBA")
        ex.write(id,[sky],kind="background")
        debris=Image.new("RGBA",(384,216))
        d=ImageDraw.Draw(debris)
        for i in range(22 if index==1 else 12):
            x0,y0=rng.randrange(15,369),rng.randrange(15,201)
            r=rng.randint(2,9 if index==1 else 5)
            shape=[(x0+math.cos(a*TAU/7)*r*rng.uniform(.62,1.23),y0+math.sin(a*TAU/7)*r*rng.uniform(.55,1)) for a in range(7)]
            d.polygon(shape,fill=(65,55,89,165))
            d.polygon([shape[3],shape[4],shape[5],(x0,y0)],fill=(97,83,120,130))
        if index in (2,3,4):
            for j in range(3):
                if index==2:
                    box=(31+j*111,17+j*38,126+j*111,143+j*38)
                    d.arc(box,190,298,fill=(112,90,133,170),width=5)
                    d.arc(box,191,298,fill=(140,111,139,160),width=1)
                else:
                    x0,y0=28+j*116,25+j*46
                    d.line((x0,y0,x0+21,y0+15,x0+30,y0+10,x0+56,y0+31),
                           fill=(109,70,160,110) if index==3 else (46,121,153,120),width=2)
        ex.write(id+"_debris",[debris],kind="background")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=Path,default=ROOT/"additional")
    parser.add_argument("--catalog",type=Path)
    args=parser.parse_args()
    repo=next(p for p in ROOT.parents if (p/".git").exists())
    path=args.catalog or repo/"prototypes/salvage-survivor-demo/src/art-catalog.js"
    baseline=json.loads(path.read_text().strip().removeprefix("window.SurvivorArtCatalog = ").removesuffix(";"))
    ex=Export(args.output,baseline)
    for id,spec in baseline.items():
        if spec["kind"]=="actor" and id!="player":
            actor(ex,id)
    equipment(ex)
    pickup_effects(ex)
    environment(ex)
    (args.output/"manifest.json").write_text(json.dumps({"source":"Original pixel drawings, geometry and periodical noise. References A01–A04.", "entries":ex.entries},indent=2)+"\n")
    print(f"Wrote {len(ex.entries)} independent source sprites or sheets")


if __name__=="__main__":
    main()
