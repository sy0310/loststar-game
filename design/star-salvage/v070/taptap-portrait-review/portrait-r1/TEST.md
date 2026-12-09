# Portrait R1 acceptance (pending actual runs)

- Run on the fixed baseline and R1 with identical viewport/safe-inset and language; use an ordinary new game (no synthetic cards); save original screenshots.
- 360×640, 360×800, 390×844 (47/8/34/8 safe area), 430×932; Chrome and WebKit, zh-CN and en; landscape 844×390 and desktop 1280×720 compare to baseline. Verify portrait CSS is inactive in landscape.
- Home: original launch-depth illustration unchanged, no cropped title/actions, start/continue, difficulty and all three services work.
- HUD: no horizontal overflow, pause target ≥44 CSS px, canvas movement from normal touch, health/XP/equipment/clock/boss and enemy warnings remain visible. Run at least one boss, check shield + full 6/6 slots.
- Upgrade: all three normal choices visible at 390×844 with standard safe area; for long fusion/English and short screens scroll through every card without obscuring footer; select all card positions, reroll, elite loot, evolution, fusion, endless growth. No changed card offers.
- Pause: status and kit before audio; all six slots and detail reachable; language change, mute, sliders, reduced motion, continue and leave. No unintended return.
- Refit/launch picker: zero and sufficient balance, actual spend, reserve/cancel refund, original starter retained after refresh; no clipped cost or button.
- Archive: every tab and locked/unlocked state, last row, detail, video and back; no spoilers or altered discovery state.
- Results: actual ordinary return and defeat, then victory/endless gate; stats/loadout/currency agree with original; retry and all four secondary actions work.
- Records: same filter values and ranking as baseline, long rule identifiers reachable, record details expandable, back returns correct screen.
- Browser layout assertion: for all visible interactive controls, no horizontal clipping (scroll vertically allowed), all actions reachable; take 9+ actual 390×844 screenshots, plus starter picker and endless gate. Compare the 21 accepted weapon asset bytes and protected JS hashes. Use same seeded parity regression if existing QA harness is available.
- Actual device safe area, background/foreground and rotation, save recovery; do not mark passed before evidence is archived.
