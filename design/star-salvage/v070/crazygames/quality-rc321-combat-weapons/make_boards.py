"""Assemble the native-art and actual-runtime screenshots into four chat review boards."""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
ICONS=ROOT.parent/"quality-rc32-weapons/review/art"
WIDTH=1410
PALETTE={"bg":"#101725","card":"#172338","border":"#375069","white":"#e9f5fa","ice":"#a8eaf2","muted":"#a8b9cb"}
WEAPONS={
    "cannon":{"no":"W01","title":"脉冲主炮","approval":"B","identify":"双导轨 · 蓝色能源舱 · 铜质导管",
        "motion":"待机 / 蓄能 / 沿导轨发射","body":"导轨前端与中央弹丸的原始发射锚点对齐。阶段截图取自同一次单武器实机布置。"},
    "drone":{"no":"W02","title":"护航无人机","approval":"B","identify":"中央机体 · 双弧形推进舱 · 双尾焰",
        "motion":"盘旋 / 转向 / 真实出弹","body":"射击时根据实际弹丸转向，双喷口跟随机体。单架与三架均使用原轨道。"},
    "arc":{"no":"W03","title":"电弧线圈","approval":"A","identify":"铜绕组 · 紫色绝缘 · 叉式电极",
        "motion":"待机 / 充能 / 单次与连续放电","body":"第一个可见放电起点经过侧挂电极，后续连锁使用原命中点。"},
}


class Board:
    def __init__(self, height, font_path):
        self.image=Image.new("RGB",(WIDTH,height),PALETTE["bg"])
        self.draw=ImageDraw.Draw(self.image)
        self.font_path=font_path

    def text(self, x,y,text,size=22,color="white"):
        self.draw.text((x,y),text,font=ImageFont.truetype(self.font_path,size),fill=PALETTE[color])

    def panel(self,x,y,w,h):
        self.draw.rectangle((x,y,x+w-1,y+h-1),fill=PALETTE["card"],outline=PALETTE["border"])

    def header(self,kicker,title,subtitle):
        self.draw.rectangle((0,0,WIDTH,4),fill=PALETTE["ice"])
        self.text(26,18,kicker,17,"ice")
        self.text(26,42,title,41)
        self.text(28,98,subtitle,19,"muted")

    def asset(self,source,x,y,w,h,scale):
        self.panel(x,y,w,h)
        img=Image.open(source).convert("RGBA")
        scaled=img.resize((img.width*scale,img.height*scale),Image.Resampling.NEAREST)
        self.image.paste(scaled,(x+(w-scaled.width)//2,y+(h-scaled.height)//2),scaled)

    def shot(self,source,x,y,w,h,label,crop=None):
        self.panel(x,y,w,h+36)
        image=Image.open(source).convert("RGB")
        if crop:
            image=image.crop(crop)
        image.thumbnail((w-2,h-2),Image.Resampling.NEAREST)
        if crop and (image.width<w-2 and image.height<h-2):
            scale=min((w-2)/image.width,(h-2)/image.height)
            image=image.resize((round(image.width*scale),round(image.height*scale)),Image.Resampling.NEAREST)
        self.image.paste(image,(x+(w-image.width)//2,y+(h-image.height)//2))
        self.text(x+10,y+h+3,label,18,"ice")


def make_weapon(weapon,info,shots,out,font):
    board=Board(1125,font)
    board.header("LOSTSHIP  /  RC3.2.1  /  "+info["no"],info["title"]+" · 实战一致性","主创定稿 "+info["approval"]+"  |  "+info["identify"])
    board.asset(ICONS/weapon/info["approval"].lower()/"128.png",26,140,200,170,1)
    board.text(27,317,"已定稿 · 128px 透明图标",17,"muted")
    for frame,label in enumerate(("待机","蓄能 / 锁定","触发")):
        x=242+frame*170
        board.asset(ROOT/"art/native"/f"rc321_{weapon}-{frame}.png",x,140,152,170,4)
        board.text(x+8,317,label+" · 原生精灵 4×",17,"muted")
    board.panel(764,140,620,170)
    board.text(785,155,info["motion"],23,"ice")
    message=info["body"]
    for i in range(0,len(message),30):
        board.text(785,199+(i//30)*30,message[i:i+30],19,"muted")
    top={
        "cannon":((600,304,801,438),(588,301,790,438),(599,305,805,441)),
        "drone":((572,237,808,394),(560,224,792,381),(578,237,814,394)),
        "arc":((587,281,853,453),(568,297,823,462),(583,282,856,460)),
    }[weapon]
    for i,(name,label) in enumerate(((f"rc32-{weapon}-fire","RC3.2 · 原战斗开火"),
                  (f"rc321-{weapon}-idle","RC3.2.1 · 新待机"),
                  (f"rc321-{weapon}-fire","RC3.2.1 · 新开火"))):
        board.shot(shots/f"{name}.png",26+i*458,362,442,283,label,top[i])
    bottom={
        "cannon":(("rc321-cannon-charge","新版 · 能源舱与导轨充能",(573,306,788,443)),
                  ("rc321-cannon-fire","新版 · 实际弹丸从炮口向右发射",(570,301,843,460))),
        "drone":(("rc32-drone-many","原版 · 多架盘旋和攻击",(443,203,986,566)),
                 ("rc321-drone-many","新版 · 多架盘旋、转向和协同出弹",(443,203,986,566))),
        "arc":(("rc32-arc-many","原版 · 多目标，放电出自主舰原点",(554,201,1076,553)),
               ("rc321-arc-many","新版 · 叉式电极放电、连锁与实际命中",(554,201,1076,553))),
    }[weapon]
    for i,(name,label,crop) in enumerate(bottom):
        board.shot(shots/f"{name}.png",26+i*685,699,667,351,label,crop)
    board.text(28,1097,"证据来自 1280 × 720 运行包 · 同条件隔离 QA 布置 · 局部等比放大",17,"muted")
    board.image.save(out/f"{info['no'].lower()}-{weapon}.png",optimize=True)


def make_mixed(shots,out,font):
    board=Board(1037,font)
    board.header("LOSTSHIP  /  RC3.2.1  /  COMBINED","三武器综合实战","B / B / A · 同场景对照、实机选卡、普通新档")
    for i,(name,label) in enumerate((("rc32-mixed-many","RC3.2 · 三武器密集战斗"),
                                      ("rc321-mixed-many","RC3.2.1 · 三武器密集战斗"))):
        board.shot(shots/f"{name}.png",26+685*i,138,666,369,label)
    board.shot(shots/"rc321-mixed-cards.png",26,560,666,369,"真实选卡 · 主炮 B / 无人机 B / 电弧 A")
    normal=shots/"rc321-normal-combined.png"
    board.shot(normal if normal.exists() else shots/"rc321-mixed-fire.png",711,560,666,369,
               "普通新档 · 通过正常选卡取得三武器" if normal.exists() else "新版 · 三武器混合攻击")
    board.text(28,981,"装备 HUD 采自新版密集实战",17,"ice")
    board.shot(shots/"rc321-mixed-many.png",370,972,197,28,"",(10,96,205,124))
    board.image.save(out/"04-combined.png",optimize=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("screens",type=Path)
    parser.add_argument("--output",type=Path,default=ROOT/"review/boards")
    parser.add_argument("--font",default="/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    for key,info in WEAPONS.items():
        make_weapon(key,info,args.screens,args.output,args.font)
    make_mixed(args.screens,args.output,args.font)


if __name__=="__main__":
    main()
