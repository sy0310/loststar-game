"""Resume fix shared by the CrazyGames RC3.6.4 and TapTap portrait R5.4 builds.

RC3.6.3 made 继续上次 wait for every later image (four zones, five bosses, old backgrounds).
One image that would not load blocked the resume even when the save was in the first zone,
and the retry button it showed then tried to save instead of resuming. Now:
  * resuming waits only for what the saved moment draws: its star zone (plus the zone it is
    fading out of) and any boss on the field; everything else keeps loading in the background
  * while it waits, the save bar says so and the continue button is disabled
  * if those images still fail, the button reads 重试续关 (Retry Resume) and resumes again
  * four English strings for those messages (presentation dictionary only)
Gameplay, numbers and the save format are untouched.
"""
import json

# background() and runArt() share one rule for which star zone a run shows.
SCENE_OLD = '''  function background() {
    const art = window.SurvivorArt;
    const camera = g?.camera || {x: 0, y: 0};
    const second = g?.time || 0;
    const index = r5Open() ? (r5StageIndex(second)+4)%worldScenes.length
      : Math.min(worldScenes.length - 1, Math.floor(second / 180));
'''
SCENE_NEW = '''  // The star zone a run shows at its current time; background() and runArt() share it.
  function worldScene(game) {
    const second = game?.time || 0;
    return r5Open(game) ? (r5StageIndex(second)+4)%worldScenes.length
      : Math.min(worldScenes.length - 1, Math.floor(second / 180));
  }
  function background() {
    const art = window.SurvivorArt;
    const camera = g?.camera || {x: 0, y: 0};
    const second = g?.time || 0;
    const index = worldScene(g);
'''

# Boss parts drawn by drawWorldBoss() and r3BossMechanics(); wrecks are not saved.
RUN_ART_AT = "  const r3Impacts = new WeakMap();\n"
RUN_ART = '''  // RC3.6.4: the images a saved run draws in its first frames, so resuming waits for these and
  // nothing else: its star zone (plus the zone it is fading out of) and any boss on the field.
  function runArt(game) {
    const index = worldScene(game);
    const scenes = [worldScenes[index]];
    if (!r5Open(game) && index > 0 && game.time - index * 180 < 2.5) scenes.push(worldScenes[index - 1]);
    const ids = scenes.flatMap(scene => worldLayers.map(([layer]) => "r2_scene_" + scene + "_" + layer));
    for (const enemy of game.enemy || []) {
      if (enemy.t !== "boss" || !(enemy.hp > 0)) continue;
      const visual = worldBossArt[showcaseCombat(game) ? bossSpec(enemy).art : enemy.t];
      if (!visual) continue;
      const pods = "r6_boss_" + r3Mechanics[visual].kind;
      ids.push(visual + "_hull", visual + "_core", visual + "_fire", pods, pods + "_lit");
    }
    return [...new Set(ids)];
  }
'''

SAVED_OLD = '''  function savedMessage() {
    $("saveStatus").textContent = storage?.volatile ? "本机存档不可用 · 本次进度不会保存" : "已保存";
    $("retrySaveBtn").textContent = "重试保存";
    $("saveBar").classList.remove("error");
    $("retrySaveBtn").hidden = true;
  }
  function storageWarning(error) {
    $("saveStatus").textContent = error.message || "保存未完成，请重试";
    $("saveBar").classList.add("error");
    $("retrySaveBtn").hidden = false;
'''
SAVED_NEW = '''  // RC3.6.4: true while the retry button should resume the saved run (its art failed to load).
  let retryResume = false;
  function savedMessage() {
    $("saveStatus").textContent = storage?.volatile ? "本机存档不可用 · 本次进度不会保存" : "已保存";
    $("retrySaveBtn").textContent = "重试保存";
    $("saveBar").classList.remove("error");
    $("retrySaveBtn").hidden = true;
    retryResume = false;
  }
  function storageWarning(error) {
    $("saveStatus").textContent = error.message || "保存未完成，请重试";
    $("saveBar").classList.add("error");
    $("retrySaveBtn").hidden = false;
    // The label names what the button retries; resumeSavedRun() switches it to resuming.
    $("retrySaveBtn").textContent = "重试保存";
    retryResume = false;
'''

RESUME_ART_AT = "  async function resumeSavedRun() {\n"
RESUME_ART = '''  // RC3.6.4: wait only for the art the saved moment draws, and say so while waiting.
  async function resumeArt(game) {
    const ids = runArt(game);
    if (window.SurvivorArt.has(ids)) return;
    $("saveBar").classList.remove("error");
    $("retrySaveBtn").hidden = true;
    $("saveStatus").textContent = "正在载入本局素材…";
    $("continueBtn").disabled = true;
    try {
      await window.SurvivorArt.need(ids);
    } catch (cause) {
      console.warn("Lostship resume art", cause);
      const error = Error("本局素材没加载完整，点重试续关再试一次");
      error.resumeArt = true;
      throw error;
    } finally {
      $("continueBtn").disabled = false;
    }
  }
'''

# RC3.6.3 waited for every image before even reading the save.
RESUME_OLD = '''    actionBusy = true;
    try {
      await window.SurvivorArt.loadAll();
      await pendingWrite;
      const current = await storage.read();
      applyStored(current.record);
      if (!storeView.active) {
        showResults(storeView.lastResult);
        return;
      }
      validateSnapshot(storeView.active.snapshot);
      const result = await storage.resume();
'''
RESUME_NEW = '''    actionBusy = true;
    try {
      await pendingWrite;
      const current = await storage.read();
      applyStored(current.record);
      if (!storeView.active) {
        showResults(storeView.lastResult);
        return;
      }
      validateSnapshot(storeView.active.snapshot);
      await resumeArt(storeView.active.snapshot.game);
      const result = await storage.resume();
'''

CATCH_OLD = '''    } catch (error) {
      storageWarning(error);
    } finally {
      actionBusy = false;
      if (g?.mode === "upgrade") updateRerollButton();
'''
CATCH_NEW = '''    } catch (error) {
      storageWarning(error);
      if (error.resumeArt) {
        retryResume = true;
        $("retrySaveBtn").textContent = "重试续关";
      }
    } finally {
      actionBusy = false;
      if (g?.mode === "upgrade") updateRerollButton();
'''

# The retry button used to fall through to saveCheckpoint(), which does nothing without a run.
RETRY_OLD = '''    if (runDetached) {
      await resumeSavedRun();
      return;
    }
    if (g?.pendingSummary) {
'''
RETRY_NEW = '''    if (runDetached || retryResume) {
      await resumeSavedRun();
      return;
    }
    if (g?.pendingSummary) {
'''

ENGLISH_AT = "window.SurvivorEnglish = {"
ENGLISH = {
    "正在载入本局素材": "Loading this run's assets",
    "本局素材没加载完整": "Some assets for this run failed to load",
    "点重试续关再试一次": "tap Retry Resume to try again",
    "重试续关": "Retry Resume",
}


def swap(text, old, new):
    assert text.count(old) == 1, old[:80]
    return text.replace(old, new)


def patch_game(game):
    for old, new in ((SCENE_OLD, SCENE_NEW), (SAVED_OLD, SAVED_NEW), (RESUME_OLD, RESUME_NEW),
                     (CATCH_OLD, CATCH_NEW), (RETRY_OLD, RETRY_NEW),
                     (RUN_ART_AT, RUN_ART + RUN_ART_AT), (RESUME_ART_AT, RESUME_ART + RESUME_ART_AT)):
        game = swap(game, old, new)
    assert "SurvivorArt.loadAll" not in game
    return game


def patch_english(english):
    assert not any(json.dumps(key, ensure_ascii=False) + ":" in english for key in ENGLISH)
    entries = "".join(json.dumps(key, ensure_ascii=False) + ": " + json.dumps(value) + ", "
                      for key, value in ENGLISH.items())
    return swap(english, ENGLISH_AT, ENGLISH_AT + entries)
