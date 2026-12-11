#!/usr/bin/env python3
"""Draw original layered pixel environments and hostile ships for the round 2 candidate."""
import argparse
import hashlib
import json
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

WIDTH, HEIGHT = 640, 360
TAU = math.tau
SCENES = {
    'deep': ('Deep Nebula', (5, 10, 23), (28, 33, 56), (46, 20, 48), 1039),
    'salvage': ('Salvage Belt', (10, 13, 23), (34, 33, 49), (40, 34, 28), 2617),
    'station': ('Broken Ring Station', (6, 14, 24), (16, 36, 45), (20, 32, 50), 1735),
    'gravity': ('Gravity Anomaly', (8, 9, 22), (28, 22, 52), (32, 17, 42), 8099),
    'storm': ('Energy Storm', (5, 15, 26), (11, 46, 57), (8, 26, 45), 5203),
}


def canvas(size=(WIDTH, HEIGHT)):
    return Image.new('RGBA', size)


def shift(rgb, amount):
    return tuple(max(0, min(255, channel + amount)) for channel in rgb)


def noise(u, v, rng):
    value = np.zeros(np.broadcast_shapes(u.shape, v.shape))
    for scale, weight in [(1, .48), (2, .26), (4, .14), (9, .075), (20, .03), (41, .015)]:
        fx, fy = rng.choice([-1, 1]) * scale, max(1, round(scale * rng.uniform(.5, 1.2)))
        value += weight * np.sin(TAU * (u * fx + v * fy) + rng.random() * TAU)
        value += weight * .55 * np.cos(TAU * (u * fy - v * fx) + rng.random() * TAU)
    return value


def far_layer(scene):
    _, base, tint, second, seed = SCENES[scene]
    rng = random.Random(seed)
    u = np.arange(WIDTH)[None, :] / WIDTH
    v = np.arange(HEIGHT)[:, None] / HEIGHT
    n = noise(u, v, rng)
    drift = .06 * np.sin(TAU * u) + .035 * np.sin(TAU * (v * 2 - u * 2))
    m = noise(u + drift, v - drift, rng)
    channel = (.5 + .5 * np.sin(TAU * (v + .22 * np.sin(TAU * u) + .13 * n + .18))) ** 2
    clouds = np.clip(.28 + n * .65 + channel * .28, 0, .95)
    if scene == 'storm':
        clouds = np.clip(.24 + channel * .48 + n * .83, 0, 1)
    broadsheet = np.clip(m * .72 + .2, 0, 1) * (.35 + .35 * channel)
    filaments = np.clip(.14 - np.abs(n + m * .52 - .14), 0, .14) * (.48 + clouds * .52)
    coarse = ((np.arange(WIDTH)[None, :] * 43 + np.arange(HEIGHT)[:, None] * 31) % 7) / 7 - .5
    rgb = (np.array(base)[None, None, :] + clouds[..., None] * np.array(tint) +
           broadsheet[..., None] * np.array(second) + filaments[..., None] * np.array(tint) +
           coarse[..., None] * 1.9)
    far = Image.fromarray(np.rint(rgb).astype('uint8'), 'RGB').convert('RGBA')
    draw = ImageDraw.Draw(far)
    for _ in range(430 if scene == 'deep' else 280):
        x, y = rng.randrange(WIDTH), rng.randrange(HEIGHT)
        strength = rng.choices([8, 14, 24, 39, 66], weights=[36, 25, 22, 10, 2])[0]
        old = far.getpixel((x, y))
        star = (min(170, old[0] + strength), min(180, old[1] + strength), min(200, old[2] + strength * 2), 255)
        draw.point((x, y), fill=star)
        if strength >= 39:
            for dx, dy in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
                tx, ty = (x + dx) % WIDTH, (y + dy) % HEIGHT
                draw.point((tx, ty), fill=shift(far.getpixel((tx, ty))[:3], strength // 4))
    return far


def dust(img, rng, points, tint, spreads=(63, 28), count=95):
    draw = ImageDraw.Draw(img)
    for _ in range(count):
        cx, cy = rng.choice(points)
        x, y = round(rng.gauss(cx, spreads[0])), round(rng.gauss(cy, spreads[1]))
        # Wrap individual dust texels to keep the layer seamless in any scroll direction.
        alpha = rng.randrange(25, 130)
        draw.point((x % WIDTH, y % HEIGHT), fill=(*tint, alpha))
        if rng.random() < .04:
            draw.point(((x + 1) % WIDTH, y % HEIGHT), fill=(*tint, alpha // 2))


def asteroid(img, position, radius, seed, ore=False):
    rng = random.Random(seed)
    draw = ImageDraw.Draw(img)
    x, y = position
    count = rng.randrange(9, 14)
    dark = (26, 28, 39)
    rock = (51, 48, 58) if not ore else (39, 59, 64)
    edge = [(round(x + math.cos(i * TAU/count) * radius * rng.uniform(.8, 1.18)),
             round(y + math.sin(i * TAU/count) * radius * rng.uniform(.45, .91))) for i in range(count)]
    draw.polygon(edge, fill=dark, outline=(16, 20, 29))
    inner = [(round((px - x) * rng.uniform(.32, .64) + x - radius * .09),
              round((py - y) * rng.uniform(.35, .78) + y - radius * .12)) for px, py in edge]
    for i in range(count):
        nxt = (i + 1) % count
        light = 7 if edge[i][1] < y else -7
        draw.polygon([edge[i], edge[nxt], inner[nxt], inner[i]], fill=shift(rock, light + rng.randrange(-9, 8)))
        if i > count // 2:
            draw.line([edge[i], edge[nxt]], fill=shift(rock, 11), width=1)
    draw.polygon(inner, fill=rock, outline=shift(rock, 5))
    for _ in range(radius // 3 + 1):
        px = x + rng.randrange(-max(1, radius // 2), max(2, radius // 2))
        py = y + rng.randrange(-max(1, radius // 4), max(2, radius // 4))
        width = rng.randrange(1, max(2, radius // 5))
        draw.polygon([(px-width,py), (px,py-2), (px+width,py), (px+width-1,py+2), (px,py+3)],
                     fill=shift(rock, rng.randrange(-13, 8)))
        if ore and width > 2:
            draw.line([(px, py - 2), (px + width - 2, py)], fill=(59, 82, 87))


def wreck(img, position, scale, angle):
    obj = canvas((146, 84))
    d = ImageDraw.Draw(obj)
    d.polygon([(8, 42), (29, 27), (51, 25), (60, 16), (119, 25), (137, 33), (132, 37),
               (140, 43), (128, 50), (136, 55), (112, 62), (62, 57), (32, 60), (14, 54)],
              fill='#232b39', outline='#181e2b')
    d.polygon([(12, 42), (32, 29), (73, 26), (111, 29), (130, 35), (120, 42), (27, 47)], fill='#384454')
    d.polygon([(21, 50), (69, 47), (89, 44), (123, 44), (128, 50), (110, 55), (36, 57)], fill='#303948')
    d.polygon([(34, 34), (53, 30), (70, 32), (68, 40), (41, 44), (25, 42)], fill='#444e60')
    for i in range(7):
        x = 73 + 7 * i
        d.line([(x, 29), (x+3, 36), (x-1, 48), (x+1, 54)], fill='#242d3a', width=2)
        d.line([(x+1, 30), (x+4, 36)], fill='#526070')
    d.polygon([(93, 37), (103, 41), (110, 38), (121, 43), (118, 51), (106, 50), (97, 46), (92, 48)], fill='#171d2a')
    for x, y in [(119, 43), (111, 48), (105, 44), (82, 37)]:
        d.line([(x-1, y), (x+2, y)], fill='#856749')
    d.rectangle((8, 45, 23, 52), fill='#1b202b', outline='#303948')
    d.line([(16, 34), (29, 27), (61, 24), (64, 20), (111, 24)], fill='#505763')
    d.rectangle((53, 52, 64, 54), fill='#67706e')
    obj = obj.resize((round(146*scale), round(84*scale)), Image.Resampling.NEAREST).rotate(angle, Image.Resampling.NEAREST, expand=True)
    img.alpha_composite(obj, (round(position[0] - obj.width / 2), round(position[1] - obj.height / 2)))


def facility(img, position, scale=1):
    x, y = position
    def p(u, v):
        return round(x + u * scale), round(y + v * scale)
    d = ImageDraw.Draw(img)
    for off in [-28, 15]:
        for i in range(4):
            y0 = -23 + i * 9
            d.polygon([p(off-11, y0+4), p(off-5, y0), p(off+4, y0), p(off+9, y0+5),
                       p(off+9, y0+9), p(off-11, y0+9)], fill='#26374a', outline='#182734')
            d.line([p(off-6, y0+2), p(off+3, y0+2)], fill='#41586a')
    d.polygon([p(-40, 15), p(38, 15), p(38, 23), p(-36, 25)], fill='#212d3b', outline='#536170')
    d.polygon([p(-14, 16), p(-17, -10), p(-4, -19), p(9, -10), p(12, 15), p(6, 22)],
              fill='#374556', outline='#1c2835')
    d.polygon([p(-13, -10), p(-4, -16), p(4, -10), p(5, 12), p(-12, 16)], fill='#4a5a68')
    d.line([p(-4, 15), p(-4, -11), p(8, -31), p(34, -31), p(38, -16)], fill='#1a2632', width=max(1, round(6*scale)))
    d.line([p(-4, 15), p(-4, -11), p(8, -31), p(34, -31), p(38, -16)], fill='#5b6773', width=max(1, round(3*scale)))
    d.polygon([p(32, -18), p(44, -18), p(46, -11), p(34, -9), p(31, -12)], fill='#394c5b', outline='#192633')
    for u, v in [(-12, 17), (4, -8), (12, -31), (37, -14), (28, 20), (-26, 20)]:
        d.line([p(u-2, v), p(u+1, v)], fill='#77674d', width=max(1, round(scale)))


def orbital_station(img):
    d = ImageDraw.Draw(img)
    origin = (330, 172)
    rng = random.Random(6301)
    def p(theta, r, height=0):
        x, y = math.cos(theta)*r*247, math.sin(theta)*r*84
        return (round(origin[0] + .961*x - .276*y), round(origin[1] + .276*x + .961*y + height))
    def c(theta1, theta2, outer, inner, h=0):
        return [p(theta1, outer, h), p(theta2, outer, h), p(theta2, inner, h), p(theta1, inner, h)]
    def rail(a, b, rad, color, h=0, width=1):
        d.line([p(a, rad, h), p(b, rad, h)], fill=color, width=width)
    for t in [0.72, 2.15, 3.69, 5.11]:
        d.polygon([p(t-.11,.75,9), p(t+.10,.75,9), p(t+.07,.13,7), p(t-.07,.13,7)], fill='#243644', outline='#182b37')
        d.line([p(t,.19,6),p(t,.76,7)], fill='#445364', width=2)
        for v in [.32,.49,.67]:
            d.line([p(t-.08,v,7),p(t+.08,v,7)], fill='#1e2d39', width=2)
    for y in range(3):
        d.polygon([(origin[0]-39+y*2,origin[1]-13+y*7), (origin[0]-12,origin[1]-27+y*7),
                   (origin[0]+16,origin[1]-23+y*7), (origin[0]+36-y,origin[1]+1+y*7),
                   (origin[0]+19,origin[1]+15+y*7), (origin[0]-23,origin[1]+13+y*7)],
                  fill=['#405263','#283a49','#1b2a38'][y], outline='#14232c')
    d.rectangle((316, 164, 348, 174), fill='#293744', outline='#677077')
    d.line([(319,167),(345,167)],fill='#82644b',width=2)
    for i in sorted(range(68), key=lambda segment: p((segment+.5)*TAU/68, .9)[1]):
        if i in {10,11,12,13,39,40,54,55}:
            continue
        a, b = (i + .025) * TAU/68, (i + .96) * TAU/68
        tone = rng.randrange(-8, 7)
        d.polygon([p(a,1,0), p(b,1,0), p(b,1,14), p(a,1,14)], fill=shift((35,47,61),tone), outline='#1b2a36')
        d.polygon([p(a,.78,0), p(b,.78,0), p(b,.78,13), p(a,.78,13)], fill=shift((29,42,54),tone), outline='#172935')
        d.polygon(c(a,b,1,.78), fill=shift((50,66,78),tone), outline='#243440')
        d.polygon(c(a+.005,b-.006,.968,.896,-1), fill=shift((58,71,82),tone))
        d.polygon(c(a+.01,b-.008,.882,.808,-1), fill=shift((43,57,72),tone))
        rail(a+.012,b-.01,.932,shift((70,84,94),tone),-1)
        rail(a+.011,b-.009,.813,'#4b626b',-1)
        if i % 3 != 1:
            d.line([p(a,.78),p(b,1)],fill='#1b2b37',width=2)
            d.line([p(a+.008,.79,-2),p(b,1,-2)],fill='#556271')
        if i % 6 in [0, 1]:
            rail(a+.012,b-.014,.858,'#74604d',0,2)
            rail(a+.02,b-.022,.855,'#9a744d')
        if i in {9,14,38,41,53,56}:
            d.line([p(b-.013,.81,8),p(a+.013,.98,9)],fill='#a77c54',width=2)
            d.line([p(a,.85),p(a-.021,.85,-10)],fill='#526275',width=2)
        if i % 9 == 0:
            d.polygon(c(a+.015,b-.02,.88,.83,-3), fill='#252e3a', outline='#596776')
            rail(a+.021,b-.024,.85,'#766e55',-3)
        if i % 7 in (2, 3, 4):
            d.polygon(c(a+.014,b-.017,.953,.91,-5), fill=shift((45,61,75),tone), outline='#233642')
            rail(a+.021,b-.024,.941,shift((79,95,105),tone),-5)
            rail(a+.028,b-.024,.926,'#454e57',-5)
        if i % 11 in (3, 4):
            d.polygon([p(a,.788,3),p(b,.788,3),p(b,.738,9),p(a,.738,9)],fill='#2d454f',outline='#243440')
            rail(a+.015,b-.015,.748,'#738087',8)
        if 16 < i < 31:
            rail(a+.01,b-.016,.986,'#43616a',9)
    for x, y in [(180, 241), (462, 96), (536, 201), (116, 123), (261, 292)]:
        d.polygon([(x-7,y-1),(x+3,y-4),(x+8,y),(x+3,y+7),(x-6,y+6)],fill='#354859',outline='#1d2d39')
        d.line([(x-6,y+2),(x+3,y-2),(x+7,y+1)],fill='#536779')
        d.line([(x-4,y+3),(x+3,y+2)],fill='#85674c')


def gravity_vortex(img):
    rng = random.Random(5721)
    d = ImageDraw.Draw(img)
    center = (392, 176)
    plum = (78, 58, 100)
    xs = np.arange(WIDTH)[None, :] - center[0]
    ys = (np.arange(HEIGHT)[:, None] - center[1] - xs * .19) / .38
    distance = np.hypot(xs, ys)
    bearing = np.arctan2(ys, xs)
    curls = (.5 + .5 * np.cos(5.7 * bearing - distance * .081 + np.cos(distance * .035))) ** 2.6
    envelope = np.clip((290 - distance) / 100, 0, 1) * np.clip((distance - 21) / 53, 0, 1)
    envelope *= np.clip((np.arange(WIDTH)[None, :] - 12) / 35, 0, 1)
    envelope *= np.clip((WIDTH - 12 - np.arange(WIDTH)[None, :]) / 64, 0, 1)
    bands = (.6 + .4 * np.cos(distance * .059 + bearing)) * envelope
    surface = np.empty((HEIGHT, WIDTH, 4), dtype='uint8')
    surface[..., :3] = (76, 54, 96)
    surface[..., 3] = np.rint(bands * (8 + 49 * curls)).astype('uint8')
    img.alpha_composite(Image.fromarray(surface, 'RGBA'))
    for band in range(17):
        arm = band % 5
        radius = 35 + band * 11
        start = arm * TAU / 5 + band * .23
        for i in range(110):
            t = start + i * .021
            r = radius + i * .9 + rng.gauss(0, 3 + radius / 110)
            px = round(center[0] + math.cos(t) * r)
            py = round(center[1] + math.sin(t) * r * .38 + math.cos(t) * r * .19)
            alpha = round((.25 + .75 * math.sin(math.pi*(i+1)/111)) * rng.randint(40, 105))
            if 10 < px < WIDTH-10 and 10 < py < HEIGHT-10:
                d.point((px, py), fill=(*plum,alpha))
                if i % 11 == 0:
                    d.point((px+1,py), fill=(*plum,alpha//2))
    shadow = canvas()
    ds = ImageDraw.Draw(shadow)
    for step in range(11):
        r = 59 - step * 5
        ds.ellipse((center[0]-r,center[1]-.43*r,center[0]+r,center[1]+.43*r), fill=(6,5,15,24+step*12))
    img.alpha_composite(shadow)


def make_scene(scene):
    _, _, _, _, seed = SCENES[scene]
    rng = random.Random(seed * 5)
    far, mid, decor = far_layer(scene), canvas(), canvas()
    if scene == 'deep':
        dust(mid, rng, [(129,99), (254,153), (495,242), (477,269)], (113,117,170), (55,25), 347)
        dust(decor, rng, [(112,81), (180,128), (515,250)], (162,149,175), (37,16), 127)
        d = ImageDraw.Draw(decor)
        for x, y in [(95, 77), (141, 93), (168, 104), (436, 81), (506, 244), (548, 260), (320, 299)]:
            d.line([(x-3,y),(x+3,y)], fill=(125,144,185,120))
            d.line([(x,y-3),(x,y+3)], fill=(125,144,185,90))
            d.point((x, y), fill=(165,177,216,205))
    elif scene == 'salvage':
        for i, (x,y,r) in enumerate([(71,74,34),(105,281,24),(187,118,15),(305,255,35),(360,284,17),
                                      (481,58,27),(502,286,42),(595,118,20),(563,317,11),(407,88,12)]):
            asteroid(mid, (x,y), r, seed+i, i % 3 == 1)
        wreck(mid, (471,171), .88, 18)
        wreck(decor, (143,214), .80, -12)
        facility(mid, (291,109), .79)
        for i, (x,y,r) in enumerate([(82,141,9),(207,246,14),(546,134,11),(575,228,8),(53,248,10),(411,311,7)]):
            asteroid(decor, (x,y), r, seed+70+i, i % 2 == 0)
        dust(decor,rng,[(111,235),(473,136),(533,295)],(116,97,76),(49,24),162)
    elif scene == 'station':
        orbital_station(mid)
        wreck(decor,(535, 75),.49,23)
        wreck(decor,(185, 278),.54,-24)
        dust(decor, rng, [(466,248),(497,92),(207,200)], (97,112,126), (45,18), 184)
    elif scene == 'gravity':
        gravity_vortex(mid)
        for i, (x,y,r) in enumerate([(148,191,10),(190,251,6),(317,222,7),(452,117,6),(562,171,8),(495,237,6)]):
            asteroid(decor, (x,y), r, seed+70+i, i % 3 == 1)
        dust(decor,rng,[(151,199),(284,239),(542,143),(432,101)], (104,87,126), (41,17), 163)
    else:
        for i, (x,y,s) in enumerate([(144,103,.65),(460,247,.85),(537,224,.47)]):
            facility(mid,(x,y),s)
            d = ImageDraw.Draw(mid)
            for segment in range(5):
                px = round(x + (-22 + segment*10)*s)
                d.line([(px, round(y+13*s)), (px+round(4*s), round(y+13*s))], fill='#426c73')
                d.line([(px, round(y+15*s)), (px+round(4*s), round(y+15*s))], fill='#2e535e')
        d = ImageDraw.Draw(decor)
        for ax, ay, length, direction in [(178,106,45,1), (487,185,37,-1), (415,227,26,1), (555,228,23,1), (84,139,23,-1)]:
            points=[(ax,ay)]
            for fraction in [1/8,2/7,4/7,5/7,1]:
                points.append((round(ax+direction*length*fraction), round(ay-length*fraction*.38+rng.randrange(-4,5))))
            d.line(points, fill=(80,146,157,108))
            d.line([(x,y+1) for x,y in points], fill=(53,95,112,49))
        dust(decor,rng,[(111,115),(457,232),(509,207)],(91,135,150),(50,17),201)
    return far, mid, decor


class ShipLayer:
    """Draw parts in the north-facing coordinate system of the existing art metadata."""
    def __init__(self, size):
        self.image = canvas((size * 2, size * 2))
        self.draw = ImageDraw.Draw(self.image)
        self.size = size

    def p(self, x, y):
        return (round((x + self.size / 2) * 2), round((y + self.size / 2) * 2))

    def polygon(self, pts, fill, outline=None):
        self.draw.polygon([self.p(*pt) for pt in pts], fill=fill, outline=outline)

    def line(self, pts, fill, width=1):
        self.draw.line([self.p(*pt) for pt in pts], fill=fill, width=width)

    def ellipse(self, x, y, rx, ry, fill, outline=None):
        self.draw.ellipse([self.p(x-rx,y-ry), self.p(x+rx,y+ry)], fill=fill, outline=outline)

    def plate(self, points, metal, depth=1):
        lowered = [(x+.65,y+depth) for x,y in points]
        self.polygon(lowered, shift(metal,-32), '#141925')
        self.polygon(points, metal, '#1e2536')
        cx = sum(p[0] for p in points)/len(points)
        cy = sum(p[1] for p in points)/len(points)
        inset = [(round(cx+(x-cx)*.72,2), round(cy+(y-cy)*.75,2)) for x,y in points]
        self.polygon([points[0],points[1],inset[1],inset[0]], shift(metal,39))
        self.polygon([points[1],points[2],inset[2],inset[1]], shift(metal,16))
        self.polygon(inset, shift(metal,8))
        self.line([inset[0],inset[1]], shift(metal,29))
        self.line([lowered[-2],lowered[-1]], shift(metal,-22), 2)
        for x,y in (inset[0],inset[-2]):
            self.line([(x,y),(x+.5,y)], shift(metal,48))
        # Stepped panel lips and rivets are limited to the broad metal plates.
        if max(p[0] for p in inset) - min(p[0] for p in inset) > 5:
            leading = inset[0]
            self.line([(leading[0],leading[1]+.6),(cx,cy+.6),(inset[-1][0],inset[-1][1])],shift(metal,-9))
            self.line([(cx-.5,cy),(cx+.5,cy)],shift(metal,21))


def mirror(points, sign):
    return [(x*sign,y) for x,y in points]


def vent(layer, x, y, span, facing=1, metal=(81,91,110)):
    layer.polygon([(x-span,y-1.6),(x+span,y-1.6),(x+span,y+2.3),(x-span,y+2.3)], shift(metal,-43), shift(metal,13))
    for notch in range(-span+1, span, 2):
        layer.line([(x+notch,y-1),(x+notch+.6*facing,y+1.7)], shift(metal,-7))
    layer.line([(x-span+.3,y+2.5),(x+span-.2,y+2.5)], shift(metal,30))


def capsule(layer, x, y, width, length, rail, inset):
    layer.plate([(x-width,y-length),(x+width-.5,y-length),(x+width,y-length+1.5),
                 (x+width,y+length-1),(x+width-1,y+length),(x-width,y+length)], rail, .7)
    layer.line([(x,y-length+.4),(x,y+length-.4)], inset, 2)


BOSSES = {
    'guardian-a': (48, (99, 91, 110), (221, 112, 104), [(0, -17)]),
    'guardian-b': (48, (96, 105, 121), (236, 140, 81), [(0, -17)]),
    'weaver': (64, (87, 90, 130), (202, 116, 209), [(-14, -24), (14, -24)]),
    'ark': (64, (92, 97, 109), (235, 138, 73), [(-22, 0), (-15, 0), (-8, 0), (8, 0), (15, 0), (22, 0)]),
    'judicator': (64, (100, 102, 123), (236, 146, 104), [(-14, -27), (14, -27)]),
}


def draw_structure(ship, hull, armor, modules, metal, power):
    if ship.startswith('guardian'):
        keel = [(-10,-16),(-5,-21),(5,-21),(10,-16),(12,-4),(10,10),(5,17),(-5,17),(-10,10),(-12,-4)]
        hull.plate(keel, shift(metal,-20), 2)
        for sign in [-1,1]:
            if ship.endswith('a'):
                hull.plate(mirror([(5,-9),(11,-12),(17,-10),(21,1),(19,11),(13,16),(7,14)],sign), shift(metal,-14), 2)
                for j in range(3):
                    y = -8+j*7
                    armor.plate(mirror([(9,y-1),(15,y-3),(18,y-1),(20,y+4),(16,y+6),(11,y+5)],sign),shift(metal,j*2-5),1.2)
                armor.line(mirror([(9,-11),(11,-7),(10,3),(12,12)],sign),shift(metal,25),2)
                vent(modules, sign*14, 12, 3, sign, metal)
                capsule(modules, sign*5, -12, 2, 5, shift(metal,5), shift(power,-55))
            else:
                # The crescent is built from separated shielding segments and structural links.
                for j in range(7):
                    a = (-72 + j*20) * math.pi/180
                    b = a + math.pi/10
                    def pt(t,r): return (sign*(math.cos(t)*r), math.sin(t)*r+.5)
                    hull.plate([pt(a,20),pt(b,20),pt(b,13),pt(a,13)], shift(metal,-21),1.4)
                    armor.plate([pt(a+.02,19.6),pt(b-.018,19.6),pt(b-.018,14.5),pt(a+.02,14.5)],shift(metal,j%3*5-3))
                    if j % 2 == 0:
                        modules.line([pt(a+.04,15.2),pt(b-.04,15.2)],shift(power,-37),2)
                hull.plate(mirror([(7,-10),(13,-12),(15,-7),(13,9),(7,12),(5,7)],sign),shift(metal,-26))
                armor.plate(mirror([(4,-18),(8,-16),(9,-6),(7,0),(4,-1),(3,-12)],sign),metal)
                vent(modules, sign*8, 12, 3, sign, metal)
        armor.plate([(-6,-9),(-4,-17),(4,-17),(6,-9),(5,5),(0,13),(-5,5)],shift(metal,5))
        capsule(modules, 0, -16, 2.1, 4.2, shift(metal,10), shift(power,-25))
        armor.line([(-4,7),(0,12),(4,7)],shift(metal,34),2)
        return
    if ship == 'weaver':
        hull.plate([(-9,-13),(0,-17),(9,-13),(12,5),(8,18),(-8,18),(-12,5)], shift(metal,-20), 2)
        hull.plate([(-15,12),(15,12),(17,17),(12,23),(-12,23),(-17,17)], shift(metal,-13))
        for sign in [-1,1]:
            hull.plate(mirror([(15,-25),(20,-23),(24,-13),(22,5),(18,13),(11,18),(9,12),(15,8),(16,-7),(10,-17)], sign), shift(metal,-19), 2)
            for ext in [[(12,-21),(16,-23),(20,-17),(18,-10),(14,-12)],[(16,-8),(21,-12),(24,-6),(23,4),(18,7),(16,2)],[(15,8),(21,5),(20,12),(14,17),(10,16)]]:
                armor.plate(mirror(ext,sign),metal,1.5)
            armor.line(mirror([(13,-16),(18,-10),(20,0),(17,10),(13,15)],sign),shift(metal,46),2)
            for x,y in [(19,-10),(20,4),(14,14)]:
                modules.ellipse(sign*x,y,2.3,1.9,shift(metal,-33),shift(metal,33))
                modules.line([(sign*(x-1),y),(sign*(x+1),y)],shift(power,-70))
            capsule(modules, sign*14, -22, 1.8, 3.5, shift(metal,8), shift(power,-28))
            vent(modules,sign*7,20,2,sign,metal)
        armor.plate([(-7,-6),(0,-11),(7,-6),(8,4),(4,12),(-4,12),(-8,4)],shift(metal,7),1.6)
        return
    if ship == 'ark':
        hull.plate([(-12,-16),(12,-16),(19,-11),(26,-4),(25,10),(19,18),(9,19),(-9,19),(-19,18),(-25,10),(-26,-4),(-19,-11)],shift(metal,-20),2.1)
        for sign in [-1,1]:
            armor.plate(mirror([(8,-11),(14,-13),(21,-8),(22,-4),(16,-2),(8,-3)],sign),metal,1.6)
            armor.plate(mirror([(7,6),(24,5),(24,11),(19,17),(10,17),(7,13)],sign),shift(metal,6),1.7)
            for column in range(3):
                px=sign*(8+column*7)
                modules.polygon([(px-3,-4),(px+2.7,-4),(px+3.2,4),(px-2.8,4)],shift(metal,-32),shift(metal,21))
                modules.ellipse(px,0,2,2,shift(power,-88),shift(metal,41))
                modules.line([(px-1,0),(px+1,0)],shift(power,-28))
            for y in [8,11,14]:
                vent(modules,sign*15,y,4,sign,metal)
        armor.plate([(-6,-13),(6,-13),(8,-6),(8,10),(5,17),(-5,17),(-8,10),(-8,-6)],shift(metal,12),2)
        capsule(modules,0,-7,2,4,shift(metal,20),shift(power,-35))
        return
    hull.plate([(-17,-3),(17,-3),(19,12),(12,18),(-12,18),(-19,12)],shift(metal,-25),1.7)
    hull.plate([(-6,-10),(6,-10),(7,14),(3,20),(-3,20),(-7,14)],shift(metal,-4))
    for sign in [-1,1]:
        hull.plate(mirror([(10,-23),(14,-27),(19,-23),(22,-5),(20,22),(16,29),(10,26),(8,5)],sign),shift(metal,-14),2)
        for i in range(5):
            y = -22 + i*9
            armor.plate(mirror([(10,y),(15,y-2),(19,y+1),(20,y+6),(16,y+9),(10,y+7)],sign),shift(metal,4+i%3*5),1.5)
            modules.line(mirror([(15,y+1),(17,y+3),(17,y+6)],sign),shift(power,-57),2)
        capsule(modules,sign*14,-22,2.4,5,shift(metal,13),shift(power,-30))
        vent(modules,sign*14,26,3,sign,metal)
    armor.plate([(-5,-5),(5,-5),(7,1),(5,12),(0,17),(-5,12),(-7,1)], shift(metal,8),1.4)


def energy_core(layer, ship, metal, power, strength):
    y = 2.0 if ship in ('ark','judicator') else 1.0
    radius = 4 if ship != 'weaver' else 4.8
    shape = [(-radius,y),(-radius*.55,y-radius),(radius*.55,y-radius),(radius,y),
             (radius*.55,y+radius),(-radius*.55,y+radius)]
    layer.plate(shape,shift(metal,-34),.75)
    layer.polygon([(x*.74,y+(py-y)*.74) for x,py in shape],shift(power,-84+strength//2),shift(power,-31+strength//4))
    layer.polygon([(x*.38,y+(py-y)*.6) for x,py in shape],shift(power,-20+strength),None)
    layer.line([(-.8,y-2),(1,y-1.4),(1.1,y+1.7)],shift(power,26+strength),2)
    for sign in [-1,1]:
        layer.line([(sign*3,y-2),(sign*4.5,y-1),(sign*4.5,y+2)],shift(metal,44))
    return layer.image


def spark_frame(size, ports, power, frame):
    layer = ShipLayer(size)
    if frame == 0:
        return layer.image
    lift = [0,1.2,2.3,1.5,.7][frame]
    for i,(x,y) in enumerate(ports):
        if len(ports)>2 and i % 3 != frame % 3:
            continue
        length = lift * (1.5 if y < -10 else .65)
        layer.polygon([(x-.65,y-.7),(x,y-1.1-length),(x+.61,y-.58),(x+.14,y+.32)],shift(power,31-frame*5))
        layer.line([(x-1.25,y-length*.75),(x+1.25,y-length*.75)],(*shift(power,-15),130))
        if frame == 2:
            layer.line([(x,y-.6),(x,y-length)],'#fff4d5',2)
    return layer.image


def wreck_frame(ship, size, assembled, power, frame):
    image = canvas((size*2,size*2))
    if frame < 5:
        for sign in [-1,1]:
            side = assembled.crop((0 if sign<0 else size,0,size if sign<0 else size*2,size*2))
            side = side.rotate(sign*frame*5, Image.Resampling.NEAREST, expand=True)
            side.putalpha(side.getchannel('A').point(lambda x: round(x * (1-frame*.18))))
            image.alpha_composite(side, (round(size-size/2+sign*(size/2+frame*3) - (side.width-size)/2),
                                         round((size*2-side.height)/2 + frame*1.2)))
    d = ImageDraw.Draw(image)
    rng = random.Random(sum(map(ord,ship)))
    for i in range(29):
        t = rng.random()*TAU
        speed = rng.uniform(.25,1.1)
        radius=(frame+1)*2.2*speed
        x,y=round(size+math.cos(t)*radius*3),round(size+math.sin(t)*radius*3)
        color=(*shift(power,45-i%7*13),max(0,255-frame*41))
        d.line([(x,y),(x+round(math.cos(t)*frame*.7),y+round(math.sin(t)*frame*.7))],fill=color,width=1+i%2)
    return image


class Export:
    def __init__(self, target):
        self.target = target
        self.entries = {}
        for folder in ['source','runtime','previews']:
            (target/folder).mkdir(parents=True,exist_ok=True)

    def asset(self, key, images, kind, duration=None):
        count = len(images)
        width,height=images[0].size
        sheet = canvas((width*count,height))
        frames=[]
        for i, image in enumerate(images):
            sheet.paste(image,(width*i,0))
            frame={'x':width*i,'y':0,'width':width,'height':height,'anchor':[width//2,height//2],
                   'bounds':list(image.getbbox() or (0,0,0,0))}
            if duration is not None:
                frame['durationMs']=duration
            frames.append(frame)
        path=self.target/'source'/f'{key}.png'
        sheet.save(path,optimize=True)
        runtime=self.target/'runtime'/f'{key}@2x.png'
        sheet.resize((sheet.width*2,sheet.height*2),Image.Resampling.NEAREST).save(runtime,optimize=True)
        self.entries[key]={'kind':kind,'nativeSize':list(sheet.size),'frames':frames,
                           'sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(),
                           'sha256':hashlib.sha256(runtime.read_bytes()).hexdigest()}
        if duration is not None:
            self.entries[key]['durationMs']=duration*count

    def preview(self,key,image):
        image.save(self.target/'previews'/f'{key}.png',optimize=True)

    def write(self):
        (self.target/'manifest.json').write_text(json.dumps(self.entries,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')


def make_boss(ship, exporter):
    size, metal, power, ports = BOSSES[ship]
    hull,armor,modules=(ShipLayer(size) for _ in range(3))
    draw_structure(ship,hull,armor,modules,metal,power)
    power_frames=[energy_core(ShipLayer(size),ship,metal,power,strength) for strength in [0,19,37,52,33,15]]
    combined=hull.image.copy()
    combined.alpha_composite(armor.image)
    combined.alpha_composite(modules.image)
    complete=combined.copy()
    complete.alpha_composite(power_frames[2])
    prefix='r2_boss_'+ship.replace('-','_')
    for label,layer in [('hull',hull),('armor',armor),('modules',modules)]:
        # These three authoring layers are also drawn independently in the engine.
        exporter.asset(f'{prefix}_{label}',[layer.image],'actor')
    exporter.asset(prefix+'_core',power_frames,'atlas',75)
    exporter.asset(prefix+'_fire',[spark_frame(size,ports,power,i) for i in range(5)],'atlas',45)
    exporter.asset(prefix+'_wreck',[wreck_frame(ship,size,complete,power,i) for i in range(7)],'atlas',75)
    background=Image.new('RGBA',complete.size,(12,17,31,255))
    background.alpha_composite(complete)
    exporter.preview(prefix,background.resize((size*8,size*8),Image.Resampling.NEAREST))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=Path(__file__).parent/'world')
    args=parser.parse_args()
    exporter=Export(args.out)
    for scene in SCENES:
        layers=make_scene(scene)
        preview=canvas()
        for name,layer in zip(['far','mid','decor'],layers):
            exporter.asset(f'r2_scene_{scene}_{name}',[layer],'background')
            preview.alpha_composite(layer)
        exporter.preview('r2_scene_'+scene,preview)
    for ship in BOSSES:
        make_boss(ship,exporter)
    exporter.write()


if __name__=='__main__':
    main()
