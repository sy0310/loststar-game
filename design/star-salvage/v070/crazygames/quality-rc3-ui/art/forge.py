"""Draw the two icon grids and panel parts from original integer-pixel geometry."""
from hashlib import sha256
from pathlib import Path
import json
from math import cos, sin, tau
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
SETS = {
    'active': 'cannon drone arc missile blade shield prism gravity repairpod',
    'passive': 'lens lock capacitor cooler magnet armor refraction singularity',
    'evo': 'piercebeam hunterswarm chainstorm meteorbarrage spiralsaw reactiveaegis kaleidoscope collapse',
    'fusion': 'thunderhive blastwheel eventhorizon ionbastion',
    'support': 'repair reserveShield salvage eliteCache thrusters plating',
    'endless': 'r5Power r5Drive r5Repair r5Tune-thunderhive r5Tune-blastwheel r5Tune-eventhorizon r5Tune-ionbastion',
}
CHROMA = {
    'ion': ('#143753','#247bb4','#42ddff','#dbfcff'),
    'weld': ('#4b2034','#97472d','#ff9d44','#fff0bc'),
    'spark': ('#252858','#6354c7','#908fff','#eae5ff'),
    'ruby': ('#571c52','#a93c91','#ff60cc','#ffe1f3'),
    'mint': ('#163b39','#32887d','#74f8c1','#e6fff2'),
    'gold': ('#433044','#9f692f','#ffc86d','#fff3ca'),
}
# Group, conductors, and screen-plane positioning remain recognizable at both precisions.
DESIGNS = {
    'cannon': ('ion', [('barrel',31,33,31)]),
    'drone': ('ion', [('drone',32,31,29)]),
    'arc': ('spark', [('circuit',31,32,32),('bolt',31,29,25)]),
    'missile': ('weld', [('rocket',31,32,34)]),
    'blade': ('ruby', [('blade',32,32,36),('core',32,32,8)]),
    'shield': ('ion', [('shield',32,32,33)]),
    'prism': ('ruby', [('crystal',32,32,27),('crystal',49,44,8),('crystal',15,23,8)]),
    'gravity': ('spark', [('orbit',32,32,27),('core',32,32,15)]),
    'repairpod': ('mint', [('pod',32,32,29)]),
    'lens': ('ion', [('orbit',32,32,27),('crystal',33,31,19)]),
    'lock': ('gold', [('chip',32,32,31),('target',32,32,19)]),
    'capacitor': ('spark', [('coil',32,32,32),('bolt',32,29,17)]),
    'cooler': ('ion', [('chip',32,32,34),('fan',32,32,21)]),
    'magnet': ('ruby', [('magnet',32,32,34)]),
    'armor': ('weld', [('shield',32,32,34),('shield',32,29,17)]),
    'refraction': ('ruby', [('crystal',25,35,23),('crystal',42,25,19),('orbit',32,32,26)]),
    'singularity': ('spark', [('orbit',31,31,32),('orbit',31,31,22),('core',31,31,10)]),
    'piercebeam': ('ion', [('orbit',29,30,25),('barrel',31,32,36),('beam',43,21,20)]),
    'hunterswarm': ('gold', [('drone',21,22,21),('drone',44,31,20),('drone',27,46,20)]),
    'chainstorm': ('spark', [('circuit',32,32,38),('core',20,18,12),('core',44,42,12),('bolt',32,32,38)]),
    'meteorbarrage': ('weld', [('rocket',20,28,22),('rocket',35,36,31),('rocket',49,40,16)]),
    'spiralsaw': ('ruby', [('orbit',32,32,25),('blade',32,33,38),('core',32,33,12)]),
    'reactiveaegis': ('mint', [('orbit',32,31,37),('shield',32,32,35),('core',32,29,14)]),
    'kaleidoscope': ('ruby', [('orbit',32,31,38),('crystal',32,21,20),('crystal',18,37,17),('crystal',46,37,17)]),
    'collapse': ('spark', [('orbit',32,32,37),('orbit',32,32,29),('crystal',32,33,25)]),
    'thunderhive': ('ion', [('circuit',32,32,44),('drone',21,20,21),('drone',45,28,23),('drone',27,46,22),('bolt',34,32,25)]),
    'blastwheel': ('weld', [('orbit',32,32,35),('blade',32,32,43),('rocket',32,33,25),('core',32,32,10)]),
    'eventhorizon': ('ruby', [('orbit',32,32,42),('orbit',32,32,31),('crystal',32,32,32)]),
    'ionbastion': ('ion', [('shield',39,30,33),('circuit',33,32,38),('barrel',27,34,37)]),
    'repair': ('mint', [('pod',32,32,33),('cross',32,32,16)]),
    'reserveShield': ('ion', [('shield',32,32,24),('orbit',32,32,31)]),
    'salvage': ('gold', [('fan',23,36,25),('fan',42,24,22),('core',23,36,8)]),
    'eliteCache': ('gold', [('pod',32,32,37),('crystal',34,28,16)]),
    'thrusters': ('ion', [('rocket',24,34,28),('rocket',40,27,25)]),
    'plating': ('mint', [('shield',26,31,31),('shield',42,37,23)]),
    'r5Power': ('gold', [('target',33,32,30),('beam',26,37,26)]),
    'r5Drive': ('ion', [('vect',32,32,37)]),
    'r5Repair': ('mint', [('circuit',32,32,36),('cross',32,32,21)]),
}
for variant, color in [('thunderhive','ion'),('blastwheel','weld'),('eventhorizon','ruby'),('ionbastion','mint')]:
    DESIGNS['r5Tune-'+variant] = (color, DESIGNS[variant][1] + [('target',32,32,40),('calibration',48,15,14)])

def angular(a, b, n=8):
    return [(cos(k*tau/n-.39)*a, sin(k*tau/n-.39)*b) for k in range(n)]

class Pixel:
    def __init__(self, size, color):
        self.image=Image.new('RGBA',(size,size))
        self.draw=ImageDraw.Draw(self.image)
        self.size=size
        self.dark,self.mid,self.glow,self.light=CHROMA[color]
        self.x=self.y=self.scale=0

    def pin(self, x, y, radius):
        self.x=x
        self.y=y
        self.scale=radius/32

    def pt(self, point):
        x,y=point
        return (round((self.x+x*self.scale)*self.size/64),round((self.y+y*self.scale)*self.size/64))

    def shape(self, points, color, outline=None):
        self.draw.polygon(list(map(self.pt, points)),fill=color,outline=outline)

    def line(self, points, color, weight=1):
        self.draw.line(list(map(self.pt, points)),fill=color,width=max(1,round(weight*self.size/64)))

    def facet(self, contour, plane, rim, shade=None):
        self.shape(contour,shade or self.dark,'#0a0c21')
        self.shape(plane,self.mid)
        self.line(rim,self.glow,2)
        if self.size==64:
            self.line(rim[:2],self.light)
            for x,y in rim[1:]:
                self.line([(x,y),(x+2,y)],'#f2cb9f')

    def barrel(self):
        self.facet([(-26,8),(-27,-4),(-18,-11),(-5,-12),(4,-17),(21,-19),(28,-13),(29,-5),(19,2),(7,3),(-2,13),(-20,15)],
                   [(-23,-4),(-14,-11),(-6,-8),(6,-16),(20,-17),(23,-11),(10,-5),(-8,5),(-21,8)],
                   [(-23,-3),(-13,-8),(-3,-7),(9,-15),(24,-14)])
        for x,y,w in [(-17,3,8),(-5,-2,8),(8,-9,9),(21,-11,4)]:
            self.shape([(x-w,y+5),(x,y),(x+w,y),(x+w-3,y+5),(x-3,y+9)],'#625c88','#171731')
            self.line([(x-4,y+2),(x+3,y+1)],'#e4bed2',2)
        self.core_at((22,-9),5)

    def core_at(self, center, radius):
        x,y=center
        for a,b,c in [(radius+2,radius+2,'#0b1028'),(radius,radius,self.mid),(radius-2,radius-2,self.glow),(radius-4,radius-4,self.light)]:
            if a>0:
                self.shape([(x+u,y+v) for u,v in angular(a,b)],c)

    def core(self):
        self.core_at((0,0),11)

    def drone(self):
        self.facet([(-26,-7),(-16,-10),(-8,-20),(6,-18),(14,-8),(27,-6),(27,8),(16,15),(6,11),(-9,12),(-22,16),(-27,8)],
                   [(-22,-6),(-13,-7),(-4,-16),(5,-15),(10,-7),(17,-5),(21,0),(11,4),(5,-2),(-7,-1),(-16,5),(-23,4)],
                   [(-20,-6),(-13,-7),(-5,-15),(4,-14),(10,-7),(22,-5)])
        self.line([(-22,11),(-14,6),(-7,6)],self.glow,3)
        self.line([(12,9),(19,10),(24,6)],self.glow,3)
        self.core_at((0,3),8)

    def rocket(self):
        self.facet([(-25,16),(-25,9),(-14,2),(-13,-7),(5,-16),(14,-22),(25,-22),(24,-9),(17,2),(5,9),(-2,20),(-11,24),(-12,14)],
                   [(-19,9),(-8,1),(-9,-5),(12,-19),(22,-20),(22,-12),(9,-5),(2,5),(-11,12)],
                   [(-19,10),(-1,0),(11,-11),(21,-19)])
        self.shape([(-29,24),(-19,6),(-8,9),(-15,17),(-21,19),(-24,24)],self.glow)
        self.line([(-24,19),(-18,12),(-14,11)],self.light,2)
        self.line([(2,2),(10,-7)],'#ffe5a7',4)

    def shield(self):
        self.facet([(-23,-22),(23,-22),(26,-16),(24,2),(18,16),(0,27),(-16,19),(-24,4),(-26,-16)],
                   [(-19,-19),(18,-19),(21,-13),(17,8),(1,23),(-16,11),(-22,-13)],
                   [(-22,-16),(-18,-19),(17,-19),(20,-15),(17,6),(0,22)])
        self.shape([(-12,-12),(12,-12),(14,-7),(10,5),(0,15),(-10,7),(-14,-6)],self.dark)
        self.line([(-8,-6),(0,-10),(8,-6),(7,4),(0,11),(-7,4),(-8,-6)],self.glow)
        if self.size==64:
            self.line([(-14,-16),(-17,-11),(-16,-3)],self.light)
            self.line([(13,8),(11,11),(4,15)],self.light)

    def blade(self):
        for k in range(4):
            def rotate(points):
                for x,y in points:
                    for _ in range(k):
                        x,y=-y,x
                    yield x,y
            outline=[(0,-6),(1,-18),(10,-24),(22,-21),(27,-13),(17,-16),(8,-12),(6,-3)]
            plane=[(2,-10),(3,-17),(10,-22),(20,-19),(13,-18),(5,-14)]
            rim=[(1,-18),(10,-24),(21,-21),(26,-15)]
            self.facet(list(rotate(outline)),list(rotate(plane)),list(rotate(rim)))
        self.core_at((0,0),8)

    def crystal(self):
        self.shape([(0,-28),(19,-9),(16,13),(-1,27),(-18,15),(-20,-6)],self.dark,'#100b29')
        self.shape([(0,-27),(18,-9),(-3,0),(-17,-7)],self.glow)
        self.shape([(-3,0),(18,-9),(15,12),(0,25)],self.mid)
        self.shape([(-17,-7),(-3,0),(0,25),(-16,12)],self.mid)
        self.line([(0,-27),(-3,0),(0,25)],self.light,2)
        self.line([(-17,-7),(-3,0),(18,-9)],self.light)
        if self.size==64:
            self.line([(7,-15),(13,-9),(6,-5)],'#fff6d6')

    def orbit(self):
        ring=[(round(x+y*.38),round(y-x*.31)) for x,y in angular(23,12,16)]
        self.line(ring+[ring[0]],self.mid,3)
        self.line(ring[1:8],self.glow,2)
        self.line(ring[2:5],self.light)
        for i in (1,6,11,14):
            x,y=ring[i]
            self.line([(x-1,y+1),(x+1,y)],self.light)

    def pod(self):
        self.facet([(-25,-9),(-10,-23),(21,-17),(25,12),(10,24),(-26,16)],
                   [(-23,-8),(-9,-19),(17,-14),(8,-5),(5,20),(-24,14)],
                   [(-24,-9),(-10,-21),(19,-16),(10,-8),(-24,-10)])
        self.shape([(-19,-4),(5,0),(4,15),(-18,12)],self.dark,'#0e132b')
        self.line([(-13,3),(-3,6)],self.glow,3)
        self.line([(-8,1),(-8,11)],self.light,2)
        self.line([(14,-2),(18,-5),(18,6),(12,12)],self.glow,2)
        self.line([(-7,-17),(0,-16),(6,-14)],self.light,2)

    def chip(self):
        self.facet([(-23,-14),(-15,-22),(20,-18),(24,-9),(22,15),(11,21),(-22,14),(-26,6)],
                   [(-19,-13),(-13,-19),(19,-15),(21,-7),(18,12),(9,17),(-19,11)],
                   [(-21,-14),(-15,-22),(20,-18),(24,-9)])
        self.shape([(-10,-8),(10,-6),(12,7),(5,10),(-9,7)],self.dark)
        for x in range(-13,20,7):
            self.line([(x,-16),(x-1,-12)],self.light)
            self.line([(x,14),(x-1,18)],self.glow)

    def target(self):
        for k in range(4):
            def rotate(x,y):
                for _ in range(k):
                    x,y=-y,x
                return x,y
            self.line([rotate(-15,-7),rotate(-15,-15),rotate(-7,-15)],self.light,2)
        self.core_at((0,0),4)

    def fan(self):
        for x,y in angular(19,19):
            self.line([(0,0),(x,y)],self.mid,5)
            self.line([(x*.73,y*.73),(x,y)],self.glow,3)
        self.core_at((0,0),8)

    def coil(self):
        self.facet([(-24,14),(-25,5),(11,-22),(25,-18),(26,-10),(-12,23),(-24,21)],
                   [(-21,9),(13,-19),(21,-16),(22,-11),(-13,19),(-21,18)],
                   [(-23,7),(12,-21),(22,-17)])
        for j in range(5):
            x,y=-16+j*8,12-j*7
            self.line([(x-4,y-7),(x+3,y+1),(x+7,y+4)],self.glow,3)
            self.line([(x-4,y-6),(x+2,y+1)],self.light)

    def circuit(self):
        arc=[(-23,11),(-23,-10),(-12,-20),(3,-20),(7,-14),(19,-13),(23,-4),(23,14),(12,20),(-7,20),(-13,12)]
        self.line(arc,self.dark,7)
        self.line(arc,self.glow,2)
        for x,y in [arc[0],arc[2],arc[4],arc[6],arc[9]]:
            self.core_at((x,y),5)

    def bolt(self):
        trace=[(15,-24),(5,-14),(5,-8),(-7,-2),(4,1),(-9,7),(-8,13),(-20,24)]
        self.line(trace,self.mid,6)
        self.line(trace,self.glow,3)
        self.line(trace,self.light)

    def magnet(self):
        self.facet([(-23,-19),(-8,-18),(-8,3),(-4,10),(6,10),(10,4),(10,-17),(24,-17),(24,8),(17,19),(10,24),(-8,23),(-17,17),(-23,7)],
                   [(-20,-15),(-12,-15),(-12,7),(-7,17),(7,17),(18,8),(18,-14),(22,-14),(22,7),(16,18),(9,22),(-6,21),(-16,14),(-20,7)],
                   [(-22,-16),(-11,-16),(-10,3),(-5,12),(6,12),(12,4),(13,-13),(22,-13)])
        self.line([(-22,-12),(-9,-12)],self.light,4)
        self.line([(12,-12),(23,-12)],'#ffeb9a',4)

    def beam(self):
        self.line([(-19,15),(22,-15)],self.glow,5)
        self.line([(-17,15),(24,-16)],self.light,2)
        self.line([(5,5),(20,-7)],self.mid)

    def cross(self):
        self.line([(-13,0),(13,0)],self.dark,13)
        self.line([(0,-13),(0,13)],self.dark,13)
        self.line([(-12,0),(12,0)],self.glow,7)
        self.line([(0,-12),(0,12)],self.glow,7)
        self.line([(-8,-1),(8,-1)],self.light)

    def vect(self):
        for offset in (-10,5):
            outline=[(-22,15+offset),(-22,3+offset),(5,-14+offset),(23,-11+offset),(16,7+offset),(11,10+offset),(12,-3+offset)]
            self.facet(outline,[(-19,5+offset),(6,-11+offset),(20,-9+offset),(12,-5+offset),(-16,13+offset)],
                       [(6,-13+offset),(22,-10+offset),(16,4+offset)])

    def calibration(self):
        for y in (-13,-5,3,11):
            self.line([(-7,y),(9 if y==3 else 3,y)],self.light,2)

def draw_icon(size, design):
    color, modules=design
    # Rasterize fresh at each grid. Larger diagrams retreat into the transparent rim.
    for fit in (1,.94,.88,.82,.76,.70):
        p=Pixel(size,color)
        for part,x,y,scale in modules:
            p.pin(32+(x-32)*fit,32+(y-32)*fit,scale*fit)
            getattr(p,part)()
        left,top,right,bottom=p.image.getbbox()
        if min(left,top,size-right,size-bottom)>=size//32:
            return p.image
    raise ValueError(f"Icon exceeds native cell: {design}")

def panels(out):
    for palette, colors in {
        'a':('#080b1a','#131b33','#334363','#586787','#9fa7bf','#54becf','#d29a55'),
        'b':('#110b28','#241744','#4a316e','#664296','#c4a1f4','#aa75f4','#ffd18e'),
    }.items():
        for kind in ('plate','elite','unknown','button'):
            dark,base,edge,ridge,bright,power,brass=colors
            if kind=='elite':
                power,bright=brass,'#ffdea5'
            if kind=='unknown':
                dark,base,edge,ridge,bright,power=('#030507','#080912','#1a2032','#32324c','#414260','#39304b')
            im=Image.new('RGBA',(50,50))
            d=ImageDraw.Draw(im)
            profile=[(0,9),(9,0),(40,0),(49,9),(49,40),(40,49),(9,49),(0,40)]
            d.polygon(profile,dark,outline=ridge)
            d.polygon([(2,10),(10,2),(39,2),(47,10),(47,39),(39,47),(10,47),(2,39)],base,outline=edge)
            d.polygon([(1,9),(9,1),(18,1),(15,4),(9,4),(4,9),(4,15),(1,18)],edge)
            d.line([(2,10),(10,2),(17,2)],bright)
            d.line([(32,47),(39,47),(47,39),(47,34)],power,2)
            d.line([(0,22),(2,22),(2,28),(0,28)],ridge)
            d.line([(49,22),(47,22),(47,28),(49,28)],ridge)
            d.line([(21,1),(29,1)],bright)
            d.line([(21,48),(29,48)],dark)
            for x,y in [(7,10),(42,10),(7,40),(42,40)]:
                d.point((x,y),bright)
                d.point((x+1,y+1),dark)
            if palette=='b':
                for x,y in [(10,7),(39,7),(10,42),(39,42)]:
                    d.polygon([(x-2,y),(x,y-2),(x+2,y),(x,y+2)],power,outline=ridge)
            else:
                for x in range(6,14,3):
                    d.line([(x,44),(x+1,44)],ridge)
            im.save(out/f'{palette}-{kind}.png')

def main():
    out=HERE/'generated'
    out.mkdir(exist_ok=True)
    records=[]
    for group, names in SETS.items():
        for identifier in names.split():
            entry={'id':identifier,'group':group,'files':{}}
            for size in (32,64):
                path=out/f'{identifier}-{size}.png'
                image=draw_icon(size,DESIGNS[identifier])
                assert image.getchannel('A').getextrema()==(0,255),identifier
                image.save(path)
                entry['files'][str(size)]={'path':path.name,'sha256':sha256(path.read_bytes()).hexdigest()}
            records.append(entry)
    panels(out)
    manifest={'icons':records,'parts':{
        file.name:sha256(file.read_bytes()).hexdigest() for file in sorted(out.glob('*-*.png'))
        if file.stem.split('-')[0] in ('a','b')}}
    (out/'index.json').write_text(json.dumps(manifest,indent=2)+'\n')

if __name__=='__main__':
    main()
