/* Keep video download errors local to the optional previews. */
(() => {
  document.addEventListener("error", event => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement)) return;
    const preview = video.closest("#r3Archive details, #r3CardPreviews details, #launchPicker details");
    if (!preview || preview.querySelector("[data-preview-retry]")) return;

    const feedback = document.createElement("div");
    feedback.className = "rc362-preview-feedback";
    feedback.dataset.previewRetry = "";
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary";
    const english = () => document.documentElement.lang.startsWith("en");
    const label = () => {
      status.textContent = english() ? "Preview unavailable." : "预览暂时无法加载。";
      button.textContent = english() ? "Retry preview" : "重试预览";
    };
    label();
    button.addEventListener("click", () => {
      // Playback is started in the click so native autoplay policies still apply.
      button.disabled = true;
      video.hidden = false;
      video.load();
      void video.play().catch(() => {
        video.hidden = true;
        button.disabled = false;
        label();
      });
    });
    video.addEventListener("playing", () => feedback.remove(), { once: true });
    feedback.append(status, " ", button);
    video.hidden = true;
    video.before(feedback);
  }, true);
})();
