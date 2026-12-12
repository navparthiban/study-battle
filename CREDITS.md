# Credits

Study Battle's characters are pixel art from [OpenGameArt.org](https://opengameart.org). Every asset in the first table is released under **CC0** (public domain), so credit isn't required, but it is given here anyway. Each license line was read on the asset's own page on the date shown.

When you add art, add a row here in the same commit: the asset's name, author, link, license line as the page shows it, the date you checked it, and the files in `public/sprites/` that came from it.

| Asset | Author | License | Checked | Files in this repo | Used for |
|---|---|---|---|---|---|
| [Animated Monsters](https://opengameart.org/content/animated-monsters) | stealthix | CC0 | 2026-10-24 | `public/sprites/stealthix-animated-monsters/zombie.png`, `skeleton.png`, `witch.png` | The Zombie, Skeleton and Witch (boss) |
| [16x16 Animated Slimes](https://opengameart.org/content/16x16-animated-slimes) | stealthix | CC0 | 2026-10-24 | `public/sprites/stealthix-animated-slimes/Slime_Medium_Green.png` | The Slime |
| [Knights](https://opengameart.org/content/knights) | zwonky | CC0 | 2026-10-24 | `public/sprites/zwonky-knights/knights.png` | The hero, a knight. The page lists "Copyright/Attribution Notice: None" and the Arne16 palette. |
| [16x16 Weapon RPG Icons](https://opengameart.org/content/16x16-weapon-rpg-icons) | Shade | CC0 | 2026-10-24 | `public/sprites/shade-weapon-icons/steel-weapons.png` | The knight's sword (one icon from the sheet) |
| [32x32 Dungeon Tileset](https://opengameart.org/content/32x32-dungeon-tileset) | stealthix | CC0 | 2026-11-19 | `public/sprites/stealthix-dungeon-tileset/tileset_dungeon.png`, `wall-cobblestone.png`, `floor-cobblestone.png` | The cobblestone wall and floor of the battle scene and the home page banner |
| [Horror Fantasy Assets](https://opengameart.org/content/horror-fantasy-assets) | stealthix | CC0 | 2026-11-19 | `public/sprites/stealthix-horror-fantasy/spritesheet.png` | The window, candelabra and grandfather clock on the dungeon wall |

Changes made to the files: `knights.png` is the original with its solid purple background colour (`#5A5268`, used nowhere else in the sheet) made transparent. `wall-cobblestone.png` is a 40×22 piece cut from `tileset_dungeon.png` (from x 28, y 71) so it can repeat; `floor-cobblestone.png` is the same piece with its four colours swapped for lighter slate tones. The other files are used unchanged.

## Fonts

The font is released under the [SIL Open Font License 1.1](https://openfontlicense.org), which allows use in an app like this one. It is loaded through `next/font/google`, which downloads it at build time and serves it from this site, so visitors' browsers make no request to Google for it. License and copyright lines are from the [google/fonts](https://github.com/google/fonts) repository, checked on 2026-10-24.

| Font | Designer | License | Copyright line | Used for |
|---|---|---|---|---|
| [DotGothic16](https://github.com/google/fonts/tree/main/ofl/dotgothic16) | Fontworks Inc. | OFL 1.1 | Copyright 2020 The DotGothic16 Project Authors (https://github.com/fontworks-fonts/DotGothic16) | Titles and headings in the game look |
| [Atkinson Hyperlegible](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegible) | Braille Institute of America, Inc. | OFL 1.1 | Copyright 2020 The Atkinson Hyperlegible Project Authors (https://github.com/googlefonts/atkinson-hyperlegible) | Questions, answers, explanations, buttons and other text read to play |
