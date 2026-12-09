/* Optional Basic Launch adapter. The standalone release does not load this script. */
(() => {
  const source = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
  let sdkGame;
  let wanted = false;
  let sent = false;

  function sync() {
    if (!sdkGame || sent === wanted) return;
    try {
      if (wanted) sdkGame.gameplayStart();
      else sdkGame.gameplayStop();
      sent = wanted;
    } catch (error) {
      sdkGame = undefined;
      console.info("CrazyGames gameplay event unavailable", error);
    }
  }

  window.LostshipCrazyGames = {
    // Called after a completed update and render, with the real simulation clock.
    frame(mode, time) {
      wanted = mode === "play" && time > 0;
      sync();
    },
  };

  const script = document.createElement("script");
  script.src = source;
  script.async = true;
  script.addEventListener("load", async () => {
    const sdk = window.CrazyGames?.SDK;
    if (!sdk) return;
    try {
      await sdk.init();
      if (sdk.environment === "disabled") return;
      const applySettings = settings => window.SurvivorAudio.setHostMuted(settings?.muteAudio === true);
      sdk.game.addSettingsChangeListener(applySettings);
      applySettings(sdk.game.settings);
      sdkGame = {
        gameplayStart: () => sdk.game.gameplayStart(),
        gameplayStop: () => sdk.game.gameplayStop(),
      };
      sync();
    } catch (error) {
      sdkGame = undefined;
      console.info("CrazyGames SDK unavailable", error);
    }
  });
  document.head.append(script);
})();
