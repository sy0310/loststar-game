"""UI and weapon-icon fixes shared by the CrazyGames RC3.6.3 build and the TapTap portrait builds.

  * the HUD loadout is rebuilt only when it changes, so weapon icons no longer blank out
  * the records page names rule sets in words and hides the picker when there is only one
  * the weapon archive count says what it counts
"""

# Rebuilding the loadout four times a second recreated every <img>; rc3-ui then reset their src,
# so a slot could show nothing until the next decode. Same markup now leaves the DOM alone.
LOADOUT_OLD = '''    $("loadout").innerHTML =
      row("武器", active, runRules().activeSlots) +
      row("配件", passive, runRules().passiveSlots);
'''
LOADOUT_NEW = '''    const loadout = $("loadout");
    const loadoutHtml =
      row("武器", active, runRules().activeSlots) +
      row("配件", passive, runRules().passiveSlots);
    if (loadout.rc363Html !== loadoutHtml || !loadout.firstChild) {
      loadout.innerHTML = loadoutHtml;
      loadout.rc363Html = loadoutHtml;
    }
'''

RULES_OLD = '''    options.replaceChildren(...rules.map(value=>{
      const option=document.createElement("option");
      option.value=value; option.textContent=value; return option;
    }));
'''
RULES_NEW = '''    let olderRules=0;
    options.replaceChildren(...rules.map(value=>{
      const option=document.createElement("option");
      // The rule key stays the value; players see a plain name instead of the internal code.
      option.value=value; option.textContent=value.startsWith(prefix+difficulty.version+"-") ?
        r5Text("当前版本","Current version") : r5Text("旧版规则 ","Older rules ")+(++olderRules);
      return option;
    }));
    const rulesLabel=options.closest("label");
    if (rulesLabel) rulesLabel.style.display=rules.length<2 ? "none" : "";
'''

COUNT_OLD = '$("r3ArchiveCount").textContent = Object.keys(archive).length + " / " + (EVO.length + FUSION.length);'
COUNT_NEW = ('$("r3ArchiveCount").textContent = r5Text("进化与融合 ","Evolved ") + '
             'Object.keys(archive).length + " / " + (EVO.length + FUSION.length);')


def swap(text, old, new):
    assert text.count(old) == 1, old[:80]
    return text.replace(old, new)


def patch_ui(game):
    game = swap(game, LOADOUT_OLD, LOADOUT_NEW)
    game = swap(game, RULES_OLD, RULES_NEW)
    game = swap(game, COUNT_OLD, COUNT_NEW)
    return game
