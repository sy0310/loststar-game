# TapTap Portrait R2 · runtime UI candidate (not signed off)

Baseline: reconstructed .4 fixed members (341e1eb), R1 implementation 25c3a478d05c966ea6ad603e5a8494fe18dcb29e, R1 static verification 451c7e98d95fabe25b16395ee9b840ba01ca98a5. R1 remains intact. The nine .4 screenshots in ../README.md are the visual reference, not R2 evidence.

## Implemented changes
- Home: retain the original launch-depth image, home composition and original buttons; ensure the three services and difficulty selector have usable touch targets.
- HUD: keep real hull, XP, clock, kills, pause, alerts and all six weapon/six support slots. Split the original two slot rows into two compact horizontal groups using CSS only, with a full-width XP line; no joystick or manual attack controls added.
- Upgrade: retain the original weapon sprites, recommendation grid area, type, name, effect, recipe, rank and level meter. Reduce card footprint, keep the reroll footer separate and scroll real long cards.
- Pause: remove the old 95px locale-button reservation; title and phase have their own rows; status and equipment before sound; original pause/return actions.
- Refit: centered panel, consistent true price/engineering rows, original ship and start-weapon options.
- Archive/detail: 3-column originals; five ≥44px tabs in a 3+2 layout; inline details and video; no change to discovery/locking logic.
- Results: 2×2 real metrics, actual result-dependent banner/metric colour, full-width retry first, four original secondary actions.
- Records: original filter values/ranking, full-width rule filter, original details and back.
- Starter picker/endless gate: use the same portrait controls. Retain pixel title font; standard text uses system font for readability. All CSS inside orientation:portrait, body.taptap-mobile; no game.js/rc3-ui.js/taptap-mobile.js or asset changes.

## Build and browser evidence
Run `python3 build.py --baseline-out /tmp/portrait-base.zip --out /tmp/portrait-r2.zip` with the archived reference and mother ZIP in their repository paths. R1 can be built separately using its existing builder. With the original .4 ZIP use `--original` (verifies the fixed SHA). Reconstructed baseline is content-verified but is not claimed to have the official ZIP container hash.

`capture.cjs` runs actual browser navigation from built game folders. No QA-injected offers or mock screens. The browser workflow uploads the screenshots, geometry, failure report and candidate ZIP even when a layout check fails. This is a first-pass browser smoke and geometry gate, not the complete R1 TEST.md or a real-phone certification. Do not infer success until run results are available. Review all screenshots manually before release.

Status at submission: source candidate; browser test results not yet established; TapTap not uploaded or published. Existing CrazyGames and .4 release packages untouched.
