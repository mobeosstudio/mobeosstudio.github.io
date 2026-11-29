# Size grids: source

Copied from the Knitmetry app repository `D:/Project/knit_app` (not edited, not recomputed).

- commit: `5305a2bdfdfbb762b412af47bf1df687f65c82c3` (branch `tmp/merge-110-trial`), committed 2026-11-29T15:59:24+02:00
- synced: 2026-11-29
- `sizeGrids.data.ts` = `apps/mobile/src/lib/sizeGrids.data.ts` byte for byte (generated in the app from kb/size_systems.json and kb/body_sizes.json)
- `sizeGridsText.json` = 44 app strings (`sg*`, `toolsSizeGrids*`, `unitCm`, `unitIn`, `garmentHat`, `wzHead`, `wzPreset*`) from `apps/mobile/src/i18n/<lang>.home.ts`, `<lang>.feedback.ts`, `<lang>.ts`, languages: ru, en, uk, de, es, fr, it, pl, pt
- `hatHeadAges.json` = `HEAD_AGE_SOURCE_MM` + `HAT_AGES` of `apps/mobile/src/lib/hatInput.ts` (mm; [a, b]; null = newborn, no number), cut out of the file by the script; `hatInput.source.txt` = that file as is. Wizard preset = `round((a+b)/2)` (the app's `headForAge()`). Per the comment in hatInput.ts: baby/toddler/child/teen [a, b] = female and male median (P50) of kb/body_measure_stats.json `head_circumference-*`; woman/man [a, b] = CYC range of kb/body_sizes.json (`head-woman`, `head-man`); newborn has no preset (kb marks the cells "disputed").
- wording rules: `apps/mobile/src/lib/sizeGridsFormat.ts`, screen `apps/mobile/src/screens/SizeGridsScreen.tsx`; ported in `src/engine/sizeGridsFormat.js`

Reproduce:

```
node scripts/sync_size_grids.mjs 5305a2bdfdfbb762b412af47bf1df687f65c82c3
```

## Ручная правка поверх хеша 5305a2bd (29.11)
Итальянские sgVarBoy «{name}, bambino» и sgVarGirl «{name}, bambina» взяты из коммита cf6047cd приложения (был «ragazzi» = подростки). При следующем запуске sync_size_grids.mjs с новым хешем, в котором уже есть cf6047cd, правка совпадёт; со старым хешем её нужно вернуть.
